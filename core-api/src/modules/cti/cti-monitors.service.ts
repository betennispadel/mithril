import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CtiMonitor } from './entities/cti-monitor.entity';
import { CtiMonitorAlert } from './entities/cti-monitor-alert.entity';
import { CtiAsset } from './entities/cti-asset.entity';
import { CtiFinding } from './entities/cti-finding.entity';
import { EventBridgeService } from '@/modules/event-bridge/publishing/event-bridge.service';
import { EVENT_CATALOG } from '@/modules/event-bridge/contracts/event-catalog';

const MONITOR_INTERVALS: Record<string, number> = {
  hourly: 60,
  every_6h: 360,
  daily: 1440,
  weekly: 10080,
};

@Injectable()
export class CtiMonitorsService {
  private readonly logger = new Logger(CtiMonitorsService.name);

  constructor(
    @InjectRepository(CtiMonitor)
    private readonly monitorRepo: Repository<CtiMonitor>,
    @InjectRepository(CtiMonitorAlert)
    private readonly alertRepo: Repository<CtiMonitorAlert>,
    @InjectRepository(CtiAsset)
    private readonly assetRepo: Repository<CtiAsset>,
    @InjectRepository(CtiFinding)
    private readonly findingRepo: Repository<CtiFinding>,
    private readonly eventEmitter: EventEmitter2,
    private readonly eventBridge: EventBridgeService,
  ) {}

  async create(
    workspaceId: string,
    dto: {
      name: string;
      query: string;
      interval?: string;
      deliveryChannels?: Record<string, any>;
    },
  ) {
    const monitor = this.monitorRepo.create({
      workspaceId,
      name: dto.name,
      query: dto.query,
      interval: dto.interval ?? 'daily',
      deliveryChannels: dto.deliveryChannels ?? {},
      lastSnapshot: {},
    });
    return this.monitorRepo.save(monitor);
  }

  async list(workspaceId: string) {
    return this.monitorRepo.find({
      where: { workspaceId },
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string, workspaceId: string) {
    const monitor = await this.monitorRepo.findOne({
      where: { id, workspaceId },
    });
    if (!monitor) throw new NotFoundException();
    return monitor;
  }

  async update(
    id: string,
    workspaceId: string,
    dto: { name?: string; query?: string; interval?: string; isActive?: boolean; deliveryChannels?: Record<string, any> },
  ) {
    const monitor = await this.findOne(id, workspaceId);
    Object.assign(monitor, dto);
    return this.monitorRepo.save(monitor);
  }

  async remove(id: string, workspaceId: string) {
    const monitor = await this.findOne(id, workspaceId);
    await this.monitorRepo.remove(monitor);
    return { success: true };
  }

  async getAlerts(id: string, workspaceId: string, limit = 20) {
    await this.findOne(id, workspaceId);
    return this.alertRepo.find({
      where: { monitorId: id },
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }

  async recordAlert(
    monitorId: string,
    workspaceId: string,
    alert: {
      changeType: string;
      summary: string;
      diffData: any;
      entityCountDelta: number;
      severity?: string;
    },
  ) {
    const a = this.alertRepo.create({
      monitorId,
      workspaceId,
      changeType: alert.changeType,
      summary: alert.summary,
      diffData: alert.diffData,
      entityCountDelta: alert.entityCountDelta,
      severity: alert.severity ?? 'info',
    });
    const saved = await this.alertRepo.save(a);

    // Increment alert count on monitor
    await this.monitorRepo.increment({ id: monitorId }, 'alertCount', 1);

    return saved;
  }

  // ── Monitor Scheduler ───────────────────────────────────────────────────

  /**
   * Runs every 5 minutes. Checks active monitors whose interval is due,
   * queries for new assets/findings matching the monitor query,
   * diffs against lastSnapshot, and creates alerts if changes detected.
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async handleMonitorSchedule(): Promise<void> {
    const now = new Date();

    const monitors = await this.monitorRepo.find({
      where: { isActive: true },
    });

    let triggered = 0;

    for (const monitor of monitors) {
      const intervalMin = MONITOR_INTERVALS[monitor.interval] ?? MONITOR_INTERVALS.daily;
      const lastRun = monitor.lastRunAt ? monitor.lastRunAt.getTime() : 0;
      const elapsed = (now.getTime() - lastRun) / (1000 * 60);

      if (elapsed < intervalMin) continue;

      try {
        await this.executeMonitorCheck(monitor);
        triggered++;
      } catch (err: any) {
        this.logger.error(
          `Monitor "${monitor.name}" check failed: ${err.message}`,
        );
      }
    }

    if (triggered > 0) {
      this.logger.log(`Monitor scheduler: executed ${triggered} monitor checks`);
    }
  }

  /**
   * Execute a single monitor check:
   * 1. Query assets matching the monitor query
   * 2. Query findings matching the monitor query
   * 3. Diff against lastSnapshot
   * 4. Create alert if changes found
   * 5. Update lastSnapshot and lastRunAt
   */
  private async executeMonitorCheck(monitor: CtiMonitor): Promise<void> {
    const query = monitor.query.toLowerCase().trim();

    // Search assets matching the query
    const matchingAssets = await this.assetRepo
      .createQueryBuilder('a')
      .where('a.workspaceId = :wid', { wid: monitor.workspaceId })
      .andWhere(
        `(LOWER(a.value) LIKE :q OR LOWER(a.type) LIKE :q OR LOWER(COALESCE(a.source, '')) LIKE :q)`,
        { q: `%${query}%` },
      )
      .select(['a.id', 'a.value', 'a.type', 'a.threatScore', 'a.firstSeenAt'])
      .orderBy('a.firstSeenAt', 'DESC')
      .take(100)
      .getMany();

    // Search findings matching the query
    const matchingFindings = await this.findingRepo
      .createQueryBuilder('f')
      .where('f.workspaceId = :wid', { wid: monitor.workspaceId })
      .andWhere(
        `(LOWER(f.name) LIKE :q OR LOWER(COALESCE(f.description, '')) LIKE :q)`,
        { q: `%${query}%` },
      )
      .select(['f.id', 'f.name', 'f.severity', 'f.firstSeenAt'])
      .orderBy('f.firstSeenAt', 'DESC')
      .take(100)
      .getMany();

    const currentSnapshot = {
      assetCount: matchingAssets.length,
      findingCount: matchingFindings.length,
      assetIds: matchingAssets.map((a) => a.id).sort(),
      findingIds: matchingFindings.map((f) => f.id).sort(),
      highestThreat: Math.max(0, ...matchingAssets.map((a) => a.threatScore || 0)),
      checkedAt: new Date().toISOString(),
    };

    const prev = monitor.lastSnapshot || {};
    const prevAssetIds: string[] = prev.assetIds || [];
    const prevFindingIds: string[] = prev.findingIds || [];

    // Diff
    const newAssetIds = currentSnapshot.assetIds.filter(
      (id) => !prevAssetIds.includes(id),
    );
    const newFindingIds = currentSnapshot.findingIds.filter(
      (id) => !prevFindingIds.includes(id),
    );
    const removedAssetIds = prevAssetIds.filter(
      (id) => !currentSnapshot.assetIds.includes(id),
    );

    const hasChanges = newAssetIds.length > 0 || newFindingIds.length > 0 || removedAssetIds.length > 0;

    if (hasChanges) {
      // Determine severity based on new findings and threat scores
      const newHighThreats = matchingAssets.filter(
        (a) => newAssetIds.includes(a.id) && (a.threatScore || 0) >= 80,
      );
      const severity = newHighThreats.length > 0
        ? 'critical'
        : newAssetIds.length > 5 || newFindingIds.length > 5
          ? 'warning'
          : 'info';

      const parts: string[] = [];
      if (newAssetIds.length > 0) parts.push(`${newAssetIds.length} new assets`);
      if (newFindingIds.length > 0) parts.push(`${newFindingIds.length} new findings`);
      if (removedAssetIds.length > 0) parts.push(`${removedAssetIds.length} removed assets`);
      const summary = `Monitor "${monitor.name}": ${parts.join(', ')} for query "${monitor.query}"`;

      await this.recordAlert(monitor.id, monitor.workspaceId, {
        changeType: newAssetIds.length > 0 ? 'new_entities' : 'entity_change',
        summary,
        diffData: {
          newAssetIds,
          newFindingIds,
          removedAssetIds,
          newHighThreats: newHighThreats.map((a) => ({
            value: a.value,
            type: a.type,
            threatScore: a.threatScore,
          })),
        },
        entityCountDelta: newAssetIds.length - removedAssetIds.length,
        severity,
      });

      // Publish event bridge notification
      await this.eventBridge.publishSafely(
        EVENT_CATALOG.cti.monitor.triggered,
        {
          monitorId: monitor.id,
          monitorName: monitor.name,
          query: monitor.query,
          newAssets: newAssetIds.length,
          newFindings: newFindingIds.length,
          severity,
          summary,
        },
        { subject: monitor.workspaceId },
      );
    }

    // Update monitor snapshot and lastRunAt
    monitor.lastSnapshot = currentSnapshot;
    monitor.lastRunAt = new Date();
    await this.monitorRepo.save(monitor);
  }
}
