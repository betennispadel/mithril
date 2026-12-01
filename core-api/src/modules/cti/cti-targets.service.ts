import { Injectable, Logger, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { Cron, CronExpression } from "@nestjs/schedule";
import { CtiTarget } from "./entities/cti-target.entity";
import { CtiAsset } from "./entities/cti-asset.entity";
import { CreateCtiTargetDto, CreateCtiTargetsBulkDto } from "./dto/create-cti-target.dto";
import { GetCtiTargetsDto } from "./dto/get-cti-targets.dto";
import { UpdateCtiTargetDto } from "./dto/update-cti-target.dto";
import { EventBridgeService } from "@/modules/event-bridge/publishing/event-bridge.service";
import { EVENT_CATALOG } from "@/modules/event-bridge/contracts/event-catalog";

/** Minutes for each named schedule */
const SCHEDULE_INTERVALS: Record<string, number> = {
  every_30m: 30,
  every_1h: 60,
  every_3h: 180,
  every_6h: 360,
  every_12h: 720,
  daily: 1440,
  every_3d: 4320,
  weekly: 10080,
  biweekly: 20160,
  monthly: 43200,
};

/** Max concurrent scan dispatches per cron cycle */
const MAX_DISPATCH_PER_CYCLE = 20;

/** Max concurrent scans per workspace */
const MAX_CONCURRENT_PER_WORKSPACE = 5;

/** If a scan has been "pending" or "scanning" for this long (ms), consider it stuck */
const STALE_SCAN_THRESHOLD_MS = 90 * 60 * 1000; // 90 minutes

/** Base backoff for retry (minutes) */
const RETRY_BACKOFF_BASE_MIN = 15;

@Injectable()
export class CtiTargetsService {
  private readonly logger = new Logger(CtiTargetsService.name);

  constructor(
    @InjectRepository(CtiTarget)
    private readonly targetRepository: Repository<CtiTarget>,
    @InjectRepository(CtiAsset)
    private readonly assetRepository: Repository<CtiAsset>,
    private readonly eventEmitter: EventEmitter2,
    private readonly eventBridge: EventBridgeService,
  ) {}

  // ── CRUD ──────────────────────────────────────────────────────────────────

  async create(dto: CreateCtiTargetDto, workspaceId: string): Promise<CtiTarget> {
    const target = this.targetRepository.create({
      ...dto,
      workspaceId,
      nextScanAt: new Date(), // scan immediately on creation
    });
    const saved = await this.targetRepository.save(target);

    this.eventEmitter.emit("cti-target.create", { target: saved, workspaceId });

    await this.eventBridge.publishSafely(
      EVENT_CATALOG.cti_target.created,
      { targetId: saved.id, targetValue: saved.value, targetType: saved.type },
      { subject: workspaceId },
    );

    return saved;
  }

  async discover(dto: CreateCtiTargetsBulkDto, workspaceId: string): Promise<CtiTarget[]> {
    const results: CtiTarget[] = [];
    for (const item of dto.targets) {
      const existing = await this.targetRepository.findOne({
        where: { workspaceId, value: item.value, type: item.type },
      });
      if (existing) {
        results.push(existing);
        this.eventEmitter.emit("cti-target.re-scan", { target: existing, workspaceId });
        continue;
      }
      const target = this.targetRepository.create({ ...item, workspaceId, nextScanAt: new Date() });
      const saved = await this.targetRepository.save(target);
      results.push(saved);
      this.eventEmitter.emit("cti-target.create", { target: saved, workspaceId });
    }
    return results;
  }

  async findAll(query: GetCtiTargetsDto, workspaceId: string): Promise<{ items: CtiTarget[]; total: number }> {
    const { page = 1, pageSize = 20, type } = query;
    const qb = this.targetRepository
      .createQueryBuilder("target")
      .where("target.workspaceId = :workspaceId", { workspaceId })
      .orderBy("target.createdAt", "DESC")
      .skip((page - 1) * pageSize)
      .take(pageSize);
    if (type) qb.andWhere("target.type = :type", { type });
    const [items, total] = await qb.getManyAndCount();
    return { items, total };
  }

  async findOne(id: string, workspaceId: string): Promise<CtiTarget> {
    const target = await this.targetRepository.findOne({ where: { id, workspaceId } });
    if (!target) throw new NotFoundException("CTI Target " + id + " not found");
    return target;
  }

  async findOneWithStats(id: string, workspaceId: string): Promise<any> {
    const target = await this.findOne(id, workspaceId);
    const assetStats = await this.assetRepository
      .createQueryBuilder("asset")
      .select("asset.type", "type")
      .addSelect("COUNT(*)", "count")
      .where("asset.ctiTargetId = :id", { id })
      .groupBy("asset.type")
      .getRawMany();
    const totalAssets = assetStats.reduce((sum, s) => sum + parseInt(s.count, 10), 0);
    const findingStats = await this.targetRepository.manager.query(
      `SELECT severity, COUNT(*) as count FROM cti_findings WHERE "workspaceId" = $1 AND "ctiTargetId" = $2 GROUP BY severity`,
      [workspaceId, id],
    );
    const totalFindings = findingStats.reduce((sum: number, s: any) => sum + parseInt(s.count, 10), 0);
    const investigationCount = await this.targetRepository.manager.query(
      `SELECT COUNT(*) as count FROM cti_investigations WHERE "ctiTargetId" = $1`,
      [id],
    );
    return {
      ...target,
      stats: {
        totalAssets,
        assetsByType: assetStats,
        totalFindings,
        findingsBySeverity: findingStats,
        totalInvestigations: parseInt(investigationCount[0]?.count ?? "0", 10),
      },
    };
  }

  async getTargetFindings(id: string, workspaceId: string, page = 1, pageSize = 20): Promise<{ items: any[]; total: number }> {
    await this.findOne(id, workspaceId);
    const [items, total]: [any[], any[]] = await Promise.all([
      this.targetRepository.manager.query(
        `SELECT id, name, severity, description, tags, "matchedAt", category, source, "firstSeenAt" as "createdAt" FROM cti_findings WHERE "workspaceId" = $1 AND "ctiTargetId" = $2 ORDER BY "firstSeenAt" DESC LIMIT $3 OFFSET $4`,
        [workspaceId, id, pageSize, (page - 1) * pageSize],
      ),
      this.targetRepository.manager.query(
        `SELECT COUNT(*) as count FROM cti_findings WHERE "workspaceId" = $1 AND "ctiTargetId" = $2`,
        [workspaceId, id],
      ),
    ]);
    return { items, total: parseInt(total[0]?.count ?? "0", 10) };
  }

  async update(id: string, dto: UpdateCtiTargetDto, workspaceId: string): Promise<CtiTarget> {
    const target = await this.findOne(id, workspaceId);
    const scheduleChanged = dto.scanSchedule !== undefined && dto.scanSchedule !== target.scanSchedule;
    Object.assign(target, dto);

    // Recalculate nextScanAt when schedule changes
    if (scheduleChanged) {
      target.nextScanAt = this.computeNextScanAt(target) as any;
      target.consecutiveFailures = 0;
      target.lastError = null as any;
    }

    return this.targetRepository.save(target);
  }

  async remove(id: string, workspaceId: string): Promise<void> {
    const target = await this.findOne(id, workspaceId);
    await this.targetRepository.remove(target);
  }

  async rescan(id: string, workspaceId: string): Promise<CtiTarget> {
    const target = await this.findOne(id, workspaceId);
    target.consecutiveFailures = 0;
    target.lastError = null as any;
    target.scanStatus = "idle";
    await this.targetRepository.save(target);
    this.eventEmitter.emit("cti-target.re-scan", { target, workspaceId });
    return target;
  }

  // ── Dashboard Stats ───────────────────────────────────────────────────────

  async getDashboardStats(workspaceId: string): Promise<Record<string, unknown>> {
    const [targets, totalTargets] = await this.targetRepository.findAndCount({ where: { workspaceId } });
    const activeTargets = targets.filter((t) => t.isEnabled).length;
    const scheduledTargets = targets.filter((t) => t.isEnabled && t.scanSchedule !== "disabled").length;
    const scanningNow = targets.filter((t) => t.scanStatus === "scanning" || t.scanStatus === "pending").length;
    const failedTargets = targets.filter((t) => t.consecutiveFailures > 0).length;

    const assetStats = await this.assetRepository
      .createQueryBuilder("a")
      .select("a.type", "type")
      .addSelect("COUNT(*)", "count")
      .addSelect("AVG(a.threatScore)", "avgScore")
      .addSelect("MAX(a.threatScore)", "maxScore")
      .where("a.workspaceId = :workspaceId", { workspaceId })
      .groupBy("a.type")
      .getRawMany();
    const totalAssets = assetStats.reduce((sum, s) => sum + parseInt(s.count, 10), 0);

    const threatDist = await this.assetRepository
      .createQueryBuilder("a")
      .select(
        `CASE WHEN a."threatScore" >= 80 THEN 'critical' WHEN a."threatScore" >= 60 THEN 'high' WHEN a."threatScore" >= 40 THEN 'medium' WHEN a."threatScore" >= 20 THEN 'low' ELSE 'info' END`,
        "level",
      )
      .addSelect("COUNT(*)", "count")
      .where("a.workspaceId = :workspaceId", { workspaceId })
      .groupBy("level")
      .getRawMany();

    const findingStats = await this.targetRepository.manager.query(
      `SELECT severity, COUNT(*) as count FROM cti_findings WHERE "workspaceId" = $1 GROUP BY severity`,
      [workspaceId],
    );
    const totalFindings = findingStats.reduce((sum: number, s: any) => sum + parseInt(s.count, 10), 0);

    const recentAssets = await this.assetRepository
      .createQueryBuilder("a")
      .where("a.workspaceId = :workspaceId", { workspaceId })
      .andWhere(`a."firstSeenAt" >= NOW() - INTERVAL '7 days'`)
      .orderBy(`a."threatScore"`, "DESC")
      .take(10)
      .getMany();

    const topThreats = await this.assetRepository
      .createQueryBuilder("a")
      .where("a.workspaceId = :workspaceId", { workspaceId })
      .andWhere(`a."threatScore" >= 60`)
      .orderBy(`a."threatScore"`, "DESC")
      .take(10)
      .getMany();

    const scanActivity = await this.targetRepository
      .createQueryBuilder("t")
      .select(`DATE(t."lastScanAt")`, "date")
      .addSelect("COUNT(*)", "count")
      .where("t.workspaceId = :workspaceId", { workspaceId })
      .andWhere(`t."lastScanAt" IS NOT NULL`)
      .andWhere(`t."lastScanAt" >= NOW() - INTERVAL '30 days'`)
      .groupBy(`DATE(t."lastScanAt")`)
      .orderBy("date", "ASC")
      .getRawMany();

    const upcomingScans = await this.targetRepository
      .createQueryBuilder("t")
      .where("t.workspaceId = :workspaceId", { workspaceId })
      .andWhere("t.isEnabled = true")
      .andWhere(`t."nextScanAt" IS NOT NULL`)
      .andWhere(`t."nextScanAt" <= NOW() + INTERVAL '24 hours'`)
      .andWhere(`t."scanSchedule" != :disabled`, { disabled: "disabled" })
      .orderBy(`t."nextScanAt"`, "ASC")
      .take(10)
      .getMany();

    return {
      totalTargets,
      activeTargets,
      scheduledTargets,
      scanningNow,
      failedTargets,
      totalAssets,
      totalFindings,
      assetsByType: assetStats,
      threatDistribution: threatDist,
      findingsBySeverity: findingStats,
      recentAssets,
      topThreats,
      scanActivity,
      upcomingScans,
    };
  }

  // ── Scheduler Stats ───────────────────────────────────────────────────────

  async getSchedulerStats(workspaceId: string): Promise<Record<string, unknown>> {
    const targets = await this.targetRepository.find({ where: { workspaceId } });

    const bySchedule: Record<string, number> = {};
    const byStatus: Record<string, number> = {};
    let totalScans = 0;
    let totalSuccessful = 0;
    let totalDurationMs = 0;
    let durationCount = 0;
    let failedTargets = 0;
    let pausedByFailure = 0;

    for (const t of targets) {
      const sched = t.scanSchedule || "disabled";
      bySchedule[sched] = (bySchedule[sched] || 0) + 1;
      const status = t.scanStatus || "idle";
      byStatus[status] = (byStatus[status] || 0) + 1;
      totalScans += t.totalScanCount || 0;
      totalSuccessful += t.successfulScanCount || 0;
      if (t.avgScanDurationMs > 0) {
        totalDurationMs += t.avgScanDurationMs;
        durationCount++;
      }
      if (t.consecutiveFailures > 0) failedTargets++;
      if (t.consecutiveFailures >= t.maxRetries) pausedByFailure++;
    }

    const nextUp = await this.targetRepository
      .createQueryBuilder("t")
      .where("t.workspaceId = :workspaceId", { workspaceId })
      .andWhere("t.isEnabled = true")
      .andWhere(`t."scanSchedule" != :disabled`, { disabled: "disabled" })
      .andWhere(`t."nextScanAt" IS NOT NULL`)
      .orderBy(`t."nextScanAt"`, "ASC")
      .take(20)
      .getMany();

    return {
      targetsBySchedule: bySchedule,
      targetsByStatus: byStatus,
      totalScansCompleted: totalScans,
      totalSuccessfulScans: totalSuccessful,
      successRate: totalScans > 0 ? Math.round((totalSuccessful / totalScans) * 100) : 0,
      avgScanDurationMs: durationCount > 0 ? Math.round(totalDurationMs / durationCount) : 0,
      failedTargets,
      pausedByFailure,
      scheduleOptions: Object.keys(SCHEDULE_INTERVALS),
      upcomingScans: nextUp.map((t) => ({
        id: t.id,
        value: t.value,
        type: t.type,
        scanSchedule: t.scanSchedule,
        scanPriority: t.scanPriority,
        nextScanAt: t.nextScanAt,
        consecutiveFailures: t.consecutiveFailures,
        avgScanDurationMs: t.avgScanDurationMs,
      })),
    };
  }

  // ── Scheduler Core ────────────────────────────────────────────────────────

  /**
   * Main scheduler cron - runs every minute.
   *
   * 1. Uses pre-computed nextScanAt (indexed) instead of calculating elapsed for every target
   * 2. Concurrency limit per workspace - does not flood the queue
   * 3. Priority ordering - higher scanPriority targets dispatch first
   * 4. Stale scan detection - resets stuck scans
   * 5. Retry backoff - exponential delay for consecutive failures
   * 6. Batch DB query - single indexed query instead of loading all targets
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async handleScheduledScans(): Promise<void> {
    const now = new Date();

    // 1. Detect and reset stale scans
    await this.resetStaleScans(now);

    // 2. Find targets that are due for scanning
    const dueTargets = await this.targetRepository
      .createQueryBuilder("t")
      .where("t.isEnabled = true")
      .andWhere(`t."scanSchedule" != :disabled`, { disabled: "disabled" })
      .andWhere("t.scanStatus NOT IN (:...activeStatuses)", {
        activeStatuses: ["pending", "scanning"],
      })
      .andWhere(`t."nextScanAt" IS NOT NULL`)
      .andWhere(`t."nextScanAt" <= :now`, { now })
      .andWhere(`t."consecutiveFailures" < t."maxRetries"`)
      .orderBy(`t."scanPriority"`, "DESC")
      .addOrderBy(`t."nextScanAt"`, "ASC")
      .take(MAX_DISPATCH_PER_CYCLE)
      .getMany();

    if (dueTargets.length === 0) return;

    // 3. Group by workspace and enforce concurrency limits
    const byWorkspace = new Map<string, CtiTarget[]>();
    for (const t of dueTargets) {
      const list = byWorkspace.get(t.workspaceId) || [];
      list.push(t);
      byWorkspace.set(t.workspaceId, list);
    }

    let dispatched = 0;

    for (const [workspaceId, targets] of byWorkspace) {
      const activeCount = await this.targetRepository.count({
        where: {
          workspaceId,
          isEnabled: true,
          scanStatus: In(["pending", "scanning"]),
        },
      });

      const slots = Math.max(0, MAX_CONCURRENT_PER_WORKSPACE - activeCount);
      const toDispatch = targets.slice(0, slots);

      for (const target of toDispatch) {
        this.eventEmitter.emit("cti-target.re-scan", { target, workspaceId });
        dispatched++;
      }
    }

    if (dispatched > 0) {
      this.logger.log(
        `Scheduler: dispatched ${dispatched} CTI scans (${byWorkspace.size} workspaces)`,
      );
    }
  }

  /**
   * Detect scans stuck in pending/scanning state and reset them.
   */
  private async resetStaleScans(now: Date): Promise<void> {
    const staleThreshold = new Date(now.getTime() - STALE_SCAN_THRESHOLD_MS);

    const staleTargets = await this.targetRepository
      .createQueryBuilder("t")
      .where("t.scanStatus IN (:...statuses)", { statuses: ["pending", "scanning"] })
      .andWhere(`t."scanStartedAt" IS NOT NULL`)
      .andWhere(`t."scanStartedAt" < :threshold`, { threshold: staleThreshold })
      .getMany();

    for (const target of staleTargets) {
      target.scanStatus = "failed";
      target.consecutiveFailures = (target.consecutiveFailures || 0) + 1;
      target.lastError = `Scan timed out (stuck for >${Math.round(STALE_SCAN_THRESHOLD_MS / 60000)}m)`;
      target.nextScanAt = this.computeNextScanAt(target) as any;
      target.currentJobId = null as any;
      target.scanStartedAt = null as any;
      await this.targetRepository.save(target);
      this.logger.warn(
        `Reset stale scan: ${target.value} (failures: ${target.consecutiveFailures}/${target.maxRetries})`,
      );
    }
  }

  /**
   * Compute the next scan time for a target.
   * Takes into account: schedule interval + exponential backoff for failures.
   */
  computeNextScanAt(target: CtiTarget): Date | null {
    const schedule = target.scanSchedule;
    if (!schedule || schedule === "disabled") return null;

    const intervalMin = SCHEDULE_INTERVALS[schedule];
    if (!intervalMin) return null;

    const baseTime = target.lastScanAt ? target.lastScanAt.getTime() : Date.now();
    let delayMin = intervalMin;

    // Exponential backoff on consecutive failures: base * 2^(failures-1)
    if (target.consecutiveFailures > 0) {
      const backoff = RETRY_BACKOFF_BASE_MIN * Math.pow(2, target.consecutiveFailures - 1);
      delayMin = Math.min(backoff, intervalMin);
    }

    return new Date(baseTime + delayMin * 60 * 1000);
  }

  // ── Scan lifecycle hooks ──────────────────────────────────────────────────

  async onScanDispatched(targetId: string, jobId: string): Promise<void> {
    await this.targetRepository.update(targetId, {
      scanStatus: "pending",
      currentJobId: jobId,
      scanStartedAt: new Date(),
    });
  }

  async onScanStarted(targetId: string): Promise<void> {
    await this.targetRepository.update(targetId, {
      scanStatus: "scanning",
      scanStartedAt: new Date(),
    });
  }

  async onScanCompleted(
    targetId: string,
    workspaceId: string,
    results: { newAssets: number; totalFindings: number; highestThreatScore: number },
  ): Promise<void> {
    const target = await this.findOne(targetId, workspaceId);
    const now = new Date();

    const durationMs = target.scanStartedAt
      ? now.getTime() - target.scanStartedAt.getTime()
      : 0;

    const prevTotal = (target.avgScanDurationMs || 0) * (target.totalScanCount || 0);
    const newTotalCount = (target.totalScanCount || 0) + 1;
    const newAvg = Math.round((prevTotal + durationMs) / newTotalCount);

    target.lastScanAt = now;
    target.scanStatus = "completed";
    target.consecutiveFailures = 0;
    target.lastError = null as any;
    target.totalScanCount = newTotalCount;
    target.successfulScanCount = (target.successfulScanCount || 0) + 1;
    target.avgScanDurationMs = newAvg;
    target.nextScanAt = this.computeNextScanAt(target) as any;
    target.scanStartedAt = null as any;
    await this.targetRepository.save(target);

    await this.eventBridge.publishSafely(
      EVENT_CATALOG.cti_target.scanned,
      {
        targetId: target.id,
        targetValue: target.value,
        targetType: target.type,
        newAssets: results.newAssets,
        totalFindings: results.totalFindings,
        highestThreatScore: results.highestThreatScore,
        scanDurationMs: durationMs,
      },
      { subject: workspaceId },
    );

    if (results.highestThreatScore >= 80) {
      const topAsset = await this.assetRepository.findOne({
        where: { ctiTargetId: target.id, workspaceId },
        order: { threatScore: "DESC" },
      });
      if (topAsset) {
        await this.eventBridge.publishSafely(
          EVENT_CATALOG.cti.threat_detected,
          {
            targetId: target.id,
            targetValue: target.value,
            assetValue: topAsset.value,
            assetType: topAsset.type,
            threatScore: topAsset.threatScore,
            source: topAsset.source ?? "pensieve",
          },
          { subject: workspaceId },
        );
      }
    }
  }

  async onScanFailed(targetId: string, workspaceId: string, error: string): Promise<void> {
    const target = await this.findOne(targetId, workspaceId);

    target.scanStatus = "failed";
    target.consecutiveFailures = (target.consecutiveFailures || 0) + 1;
    target.lastError = error?.substring(0, 2000) || "Unknown error";
    target.totalScanCount = (target.totalScanCount || 0) + 1;
    target.scanStartedAt = null as any;
    target.nextScanAt = this.computeNextScanAt(target) as any;
    await this.targetRepository.save(target);

    if (target.consecutiveFailures >= target.maxRetries) {
      this.logger.warn(
        `Target ${target.value} paused: ${target.consecutiveFailures} consecutive failures (max: ${target.maxRetries})`,
      );
    }
  }

  async onInvestigationCompleted(
    investigationId: string,
    workspaceId: string,
    results: { query: string; entityCount: number; findingCount: number; targetId?: string },
  ): Promise<void> {
    await this.eventBridge.publishSafely(
      EVENT_CATALOG.cti.investigation.completed,
      {
        investigationId,
        query: results.query,
        entityCount: results.entityCount,
        findingCount: results.findingCount,
        targetId: results.targetId,
      },
      { subject: workspaceId },
    );
  }
}
