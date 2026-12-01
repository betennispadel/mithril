import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { AgentFunction } from './agent-function';
import type { AgentFunctionContext } from './types';
import { AgentMode } from '@/modules/agents/enums/agent.enums';
import { CtiTargetsService } from '@/modules/cti/cti-targets.service';
import { CtiAssetsService } from '@/modules/cti/cti-assets.service';
import { CtiInvestigationsService } from '@/modules/cti/cti-investigations.service';
import { CtiActorsService } from '@/modules/cti/cti-actors.service';
import { CtiMonitorsService } from '@/modules/cti/cti-monitors.service';
import { CtiTargetType } from '@/modules/cti/enums/cti-types.enum';

const CtiTargetTypeValues = [
  'DOMAIN',
  'IP',
  'URL',
  'ONION',
  'EMAIL',
  'USERNAME',
  'PHONE',
  'FILE_HASH',
  'CRYPTO_WALLET',
  'ASN',
  'THREAT_ACTOR',
  'ORGANIZATION',
  'CVE',
  'KEYWORD',
  'TELEGRAM_CHANNEL',
  'APP_PACKAGE',
] as const;

@Injectable()
export class CtiTools {
  constructor(
    readonly ctiTargetsService: CtiTargetsService,
    readonly ctiAssetsService: CtiAssetsService,
    readonly ctiInvestigationsService: CtiInvestigationsService,
    readonly ctiActorsService: CtiActorsService,
    readonly ctiMonitorsService: CtiMonitorsService,
  ) {}

  // ---------------------------------------------------------------------------
  // READ-ONLY TOOLS
  // ---------------------------------------------------------------------------

  @AgentFunction({
    name: 'query_cti_dashboard',
    description: [
      'Returns a full overview of the workspace threat intelligence posture.',
      'Includes target counts, asset breakdown by type, threat distribution,',
      'top threats, recent assets, finding severity breakdown, and scan activity.',
      'Use this as the starting point before diving into specific targets or assets.',
    ],
    inputSchema: z.object({}),
    permissions: ['vulnerability.read'],
    readOnly: true,
  })
  async queryDashboard(_input: Record<string, never>, ctx: AgentFunctionContext) {
    try {
      const stats = await this.ctiTargetsService.getDashboardStats(ctx.workspaceId);
      return stats;
    } catch (err) {
      return { error: (err as Error).message ?? String(err) };
    }
  }

  // ---------------------------------------------------------------------------

  private static readonly queryTargetsSchema = z.object({
    type: z.enum(CtiTargetTypeValues).optional().describe('Filter by target type'),
    page: z.number().int().min(1).optional().default(1).describe('Page number (1-indexed)'),
    pageSize: z.number().int().min(1).max(100).optional().default(20).describe('Results per page'),
    status: z.string().optional().describe('Filter by scan status (e.g. ACTIVE, PENDING, FAILED)'),
  });

  @AgentFunction({
    name: 'query_cti_targets',
    description: [
      'List CTI monitoring targets for the workspace.',
      'Each target has a type (domain, IP, CVE, etc.), a scan schedule,',
      'scan status, and aggregated asset/finding/investigation counts.',
      'Use page/pageSize for pagination; use type to narrow by target category.',
    ],
    inputSchema: CtiTools.queryTargetsSchema,
    permissions: ['vulnerability.read'],
    readOnly: true,
  })
  async queryTargets(
    input: z.infer<typeof CtiTools.queryTargetsSchema>,
    ctx: AgentFunctionContext,
  ) {
    try {
      const { type, page, pageSize } = input;
      const result = await this.ctiTargetsService.findAll(
        { page, pageSize, type: type as CtiTargetType },
        ctx.workspaceId,
      );
      return result;
    } catch (err) {
      return { error: (err as Error).message ?? String(err) };
    }
  }

  // ---------------------------------------------------------------------------

  private static readonly queryFindingsSchema = z.object({
    targetId: z.string().uuid().describe('ID of the CTI target whose findings to fetch'),
    page: z.number().int().min(1).optional().default(1).describe('Page number (1-indexed)'),
    pageSize: z.number().int().min(1).max(100).optional().default(20).describe('Results per page'),
  });

  @AgentFunction({
    name: 'query_cti_findings',
    description: [
      'List threat findings discovered for a specific CTI target.',
      'Findings represent actionable intelligence items such as exposed credentials,',
      'leaked data, infrastructure misconfigurations, or dark-web mentions.',
      'Requires a targetId — use query_cti_targets first to find target IDs.',
    ],
    inputSchema: CtiTools.queryFindingsSchema,
    permissions: ['vulnerability.read'],
    readOnly: true,
  })
  async queryFindings(
    input: z.infer<typeof CtiTools.queryFindingsSchema>,
    ctx: AgentFunctionContext,
  ) {
    try {
      const { targetId, page, pageSize } = input;
      const result = await (this.ctiTargetsService as any).getTargetFindings(
        targetId,
        ctx.workspaceId,
        page,
        pageSize,
      );
      return result;
    } catch (err) {
      return { error: (err as Error).message ?? String(err) };
    }
  }

  // ---------------------------------------------------------------------------

  private static readonly queryAssetsSchema = z.object({
    type: z.enum(CtiTargetTypeValues).optional().describe('Filter assets by entity type'),
    ctiTargetId: z.string().uuid().optional().describe('Filter assets belonging to a specific CTI target'),
    page: z.number().int().min(1).optional().default(1).describe('Page number (1-indexed)'),
    pageSize: z.number().int().min(1).max(100).optional().default(20).describe('Results per page'),
  });

  @AgentFunction({
    name: 'query_cti_assets',
    description: [
      'List threat intelligence entities (assets) discovered across all monitored targets.',
      'Assets include IPs, domains, emails, CVEs, threat actors, file hashes, crypto wallets, etc.',
      'Each asset carries a threat score, confidence level, and optional enrichment data.',
      'Filter by type or by a specific target; paginate with page/pageSize.',
    ],
    inputSchema: CtiTools.queryAssetsSchema,
    permissions: ['vulnerability.read'],
    readOnly: true,
  })
  async queryAssets(
    input: z.infer<typeof CtiTools.queryAssetsSchema>,
    ctx: AgentFunctionContext,
  ) {
    try {
      const { type, ctiTargetId, page, pageSize } = input;
      const result = await this.ctiAssetsService.findAll(
        { page, pageSize, type, ctiTargetId },
        ctx.workspaceId,
      );
      return result;
    } catch (err) {
      return { error: (err as Error).message ?? String(err) };
    }
  }

  // ---------------------------------------------------------------------------

  private static readonly threatGraphSchema = z.object({
    rootAssetId: z
      .string()
      .uuid()
      .optional()
      .describe('Asset ID to use as the graph root; omit to get the full workspace graph'),
    depth: z
      .number()
      .int()
      .min(1)
      .max(5)
      .optional()
      .default(2)
      .describe('BFS depth to traverse from the root asset (1–5, default 2)'),
  });

  @AgentFunction({
    name: 'get_threat_graph',
    description: [
      'Returns an entity-relationship graph showing how threat intelligence assets connect.',
      'Nodes are assets (IPs, domains, actors, CVEs, …); edges represent observed relationships.',
      'Provide rootAssetId to focus on a specific entity, or omit it for the full workspace graph.',
      'Adjust depth (1–5) to control traversal breadth — higher values return larger graphs.',
    ],
    inputSchema: CtiTools.threatGraphSchema,
    permissions: ['vulnerability.read'],
    readOnly: true,
  })
  async getThreatGraph(
    input: z.infer<typeof CtiTools.threatGraphSchema>,
    ctx: AgentFunctionContext,
  ) {
    try {
      const { rootAssetId, depth } = input;
      const graph = await this.ctiAssetsService.getGraph(ctx.workspaceId, rootAssetId, depth);
      return graph;
    } catch (err) {
      return { error: (err as Error).message ?? String(err) };
    }
  }

  // ---------------------------------------------------------------------------

  private static readonly getInvestigationSchema = z.object({
    investigationId: z.string().uuid().describe('ID of the CTI investigation to retrieve'),
    page: z.number().int().min(1).optional().default(1).describe('Page for paginated entities/findings'),
    pageSize: z.number().int().min(1).max(100).optional().default(20).describe('Results per page'),
  });

  @AgentFunction({
    name: 'get_cti_investigation',
    description: [
      'Retrieve full detail for a CTI investigation, including AI-generated summary,',
      'pipeline progress (10-step analysis workflow), associated entities, and findings.',
      'Also returns source references and graph construction status.',
      'Use query_cti_targets or query_cti_assets to find relevant investigation IDs.',
    ],
    inputSchema: CtiTools.getInvestigationSchema,
    permissions: ['vulnerability.read'],
    readOnly: true,
  })
  async getInvestigation(
    input: z.infer<typeof CtiTools.getInvestigationSchema>,
    ctx: AgentFunctionContext,
  ) {
    try {
      const { investigationId, page, pageSize } = input;
      const [detail, summary, timeline] = await Promise.all([
        this.ctiInvestigationsService.findOneWithEntities(
          investigationId,
          ctx.workspaceId,
          page,
          pageSize,
        ),
        this.ctiInvestigationsService.getSummary(investigationId, ctx.workspaceId),
        this.ctiInvestigationsService.getTimeline(investigationId, ctx.workspaceId),
      ]);
      return { ...detail, summary, timeline };
    } catch (err) {
      return { error: (err as Error).message ?? String(err) };
    }
  }

  // ---------------------------------------------------------------------------

  private static readonly actorProfileSchema = z.object({
    handle: z.string().min(1).describe('Threat actor handle or username to look up'),
  });

  @AgentFunction({
    name: 'get_actor_profile',
    description: [
      'Fetch the profile of a known threat actor by their handle.',
      'Returns aliases, activity timeline, associated infrastructure, TTPs,',
      'and linked entities discovered across workspace investigations.',
      'Use query_cti_assets with type THREAT_ACTOR to discover available handles.',
    ],
    inputSchema: CtiTools.actorProfileSchema,
    permissions: ['vulnerability.read'],
    readOnly: true,
  })
  async getActorProfile(
    input: z.infer<typeof CtiTools.actorProfileSchema>,
    ctx: AgentFunctionContext,
  ) {
    try {
      const profile = await this.ctiActorsService.getByHandle(ctx.workspaceId, input.handle);
      return profile;
    } catch (err) {
      return { error: (err as Error).message ?? String(err) };
    }
  }

  // ---------------------------------------------------------------------------

  private static readonly exportSchema = z.object({
    format: z
      .enum(['stix', 'misp', 'yara', 'sigma', 'snort', 'csv'])
      .describe(
        'Export format: stix (STIX 2.1 bundle), misp (MISP event), yara (YARA rules), ' +
          'sigma (Sigma rules), snort (Snort rules), csv (flat CSV)',
      ),
  });

  @AgentFunction({
    name: 'export_threat_intel',
    description: [
      'Export workspace threat intelligence assets in a standard interoperability format.',
      'Supported formats: STIX 2.1, MISP event, YARA rules, Sigma rules, Snort rules, CSV.',
      'Use STIX/MISP for platform integrations; YARA/Sigma/Snort for detection tooling;',
      'CSV for spreadsheet analysis or manual review.',
    ],
    inputSchema: CtiTools.exportSchema,
    permissions: ['vulnerability.read'],
    readOnly: true,
  })
  async exportThreatIntel(
    input: z.infer<typeof CtiTools.exportSchema>,
    ctx: AgentFunctionContext,
  ) {
    try {
      const { format } = input;
      switch (format) {
        case 'stix':
          return await this.ctiAssetsService.exportStix(ctx.workspaceId);
        case 'misp':
          return await this.ctiAssetsService.exportMisp(ctx.workspaceId);
        case 'yara':
          return await this.ctiAssetsService.exportYara(ctx.workspaceId);
        case 'sigma':
          return await this.ctiAssetsService.exportSigma(ctx.workspaceId);
        case 'snort':
          return await this.ctiAssetsService.exportSnort(ctx.workspaceId);
        case 'csv':
          return await this.ctiAssetsService.exportCsv(ctx.workspaceId);
        default: {
          const _exhaustive: never = format;
          return { error: `Unknown export format: ${_exhaustive}` };
        }
      }
    } catch (err) {
      return { error: (err as Error).message ?? String(err) };
    }
  }

  // ---------------------------------------------------------------------------

  @AgentFunction({
    name: 'query_cti_monitors',
    description: [
      'List all active CTI monitors for the workspace and their recent alerts.',
      'Monitors continuously watch keywords, infrastructure, actors, or other targets',
      'and fire alerts when new intelligence is discovered.',
      'Returns each monitor with metadata and up to 5 most recent alerts.',
    ],
    inputSchema: z.object({}),
    permissions: ['vulnerability.read'],
    readOnly: true,
  })
  async queryMonitors(_input: Record<string, never>, ctx: AgentFunctionContext) {
    try {
      const monitors = await this.ctiMonitorsService.list(ctx.workspaceId);

      const monitorsWithAlerts = await Promise.all(
        (monitors as any[]).map(async (monitor: any) => {
          try {
            const alerts = await this.ctiMonitorsService.getAlerts(
              monitor.id,
              ctx.workspaceId,
              5,
            );
            return { ...monitor, recentAlerts: alerts };
          } catch {
            return { ...monitor, recentAlerts: [] };
          }
        }),
      );

      return { monitors: monitorsWithAlerts, total: monitorsWithAlerts.length };
    } catch (err) {
      return { error: (err as Error).message ?? String(err) };
    }
  }

  // ---------------------------------------------------------------------------
  // MUTATING TOOLS
  // ---------------------------------------------------------------------------

  private static readonly startScanSchema = z.object({
    value: z
      .string()
      .min(1)
      .describe(
        'The target value to monitor — e.g. "example.com", "192.168.1.1", ' +
          '"CVE-2024-1234", "admin@example.com", a file hash, etc.',
      ),
    type: z
      .enum(CtiTargetTypeValues)
      .optional()
      .describe(
        'Explicit target type. If omitted the platform will attempt to auto-detect it.',
      ),
    scanSchedule: z
      .string()
      .optional()
      .describe(
        'Cron expression for recurring scans, e.g. "0 0 * * *" for daily at midnight. ' +
          'Omit for a one-time scan.',
      ),
  });

  @AgentFunction({
    name: 'start_cti_scan',
    description: [
      'Add a new target to CTI monitoring and immediately trigger an initial intelligence scan.',
      'The platform collects threat data from OSINT sources, dark-web monitors,',
      'threat feeds, and enrichment APIs for the target.',
      'Optionally supply a cron scanSchedule for recurring scans.',
      'Returns the created target record including its assigned ID.',
    ],
    inputSchema: CtiTools.startScanSchema,
    permissions: ['vulnerability.write'],
    readOnly: false,
    modes: [AgentMode.AGENT],
  })
  async startCtiScan(
    input: z.infer<typeof CtiTools.startScanSchema>,
    ctx: AgentFunctionContext,
  ) {
    try {
      const { value, type, scanSchedule } = input;
      const dto: Record<string, any> = { value };
      if (type !== undefined) dto.type = type;
      if (scanSchedule !== undefined) dto.scanSchedule = scanSchedule;

      const target = await this.ctiTargetsService.create(dto as any, ctx.workspaceId);
      return target;
    } catch (err) {
      return { error: (err as Error).message ?? String(err) };
    }
  }
}
