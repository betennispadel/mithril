import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { AgentFunction } from './agent-function';
import type { AgentFunctionContext } from './types';
import { AgentMode } from '@/modules/agents/enums/agent.enums';
import { PhishingCampaignsService } from '@/modules/phishing-campaigns/phishing-campaigns.service';
import { PhishingTemplatesService } from '@/modules/phishing-campaigns/phishing-templates.service';

const TemplatePresetValues = [
  'password-reset',
  'it-helpdesk',
  'ceo-urgent',
  'mfa-verify',
  'invoice-payment',
  'shared-document',
  'delivery-notification',
  'hr-policy-update',
  'security-alert',
  'calendar-invite',
  'custom',
] as const;

const LandingPresetValues = [
  'generic-login',
  'o365-login',
  'google-login',
  'outlook-web',
  'dropbox-login',
  'docusign-login',
  'custom',
] as const;

@Injectable()
export class PhishingTools {
  constructor(
    readonly phishingCampaignsService: PhishingCampaignsService,
    readonly phishingTemplatesService: PhishingTemplatesService,
  ) {}

  // ---------------------------------------------------------------------------
  // READ-ONLY TOOLS
  // ---------------------------------------------------------------------------

  private static readonly queryCampaignsSchema = z.object({
    status: z
      .enum(['draft', 'running', 'completed', 'failed'])
      .optional()
      .describe('Filter by campaign status'),
    page: z.number().int().min(1).optional().default(1),
    pageSize: z.number().int().min(1).max(100).optional().default(20),
  });

  @AgentFunction({
    name: 'query_phishing_campaigns',
    description: [
      'List phishing simulation campaigns in the workspace.',
      'Each campaign shows its name, target domain, recipient count, status (draft/running/completed/failed),',
      'template preset, and aggregated stats (emails sent, opened, links clicked, credentials submitted, reported).',
      'Filter by status; paginate with page/pageSize.',
    ],
    inputSchema: PhishingTools.queryCampaignsSchema,
    permissions: ['vulnerability.read'],
    readOnly: true,
  })
  async queryCampaigns(
    input: z.infer<typeof PhishingTools.queryCampaignsSchema>,
    ctx: AgentFunctionContext,
  ) {
    try {
      const result = await this.phishingCampaignsService.findAll(input, ctx.workspaceId);
      return result;
    } catch (err) {
      return { error: (err as Error).message ?? String(err) };
    }
  }

  // ---------------------------------------------------------------------------

  private static readonly getResultsSchema = z.object({
    campaignId: z.string().uuid().describe('ID of the phishing campaign to get results for'),
  });

  @AgentFunction({
    name: 'get_phishing_results',
    description: [
      'Get detailed results for a specific phishing simulation campaign.',
      'Returns individual recipient interactions: who opened the email, who clicked links,',
      'who submitted credentials, and who reported the phishing attempt.',
      'Also includes the campaign configuration and overall stats.',
    ],
    inputSchema: PhishingTools.getResultsSchema,
    permissions: ['vulnerability.read'],
    readOnly: true,
  })
  async getPhishingResults(
    input: z.infer<typeof PhishingTools.getResultsSchema>,
    ctx: AgentFunctionContext,
  ) {
    try {
      const [campaign, results] = await Promise.all([
        this.phishingCampaignsService.findOne(input.campaignId, ctx.workspaceId),
        this.phishingCampaignsService.getResults(input.campaignId, ctx.workspaceId),
      ]);
      return { campaign, results };
    } catch (err) {
      return { error: (err as Error).message ?? String(err) };
    }
  }

  // ---------------------------------------------------------------------------

  @AgentFunction({
    name: 'get_phishing_templates',
    description: [
      'List available phishing email and landing page templates.',
      'Templates define the email body/subject and the credential-harvesting page.',
      'Returns both built-in presets and custom templates created by workspace members.',
      'Use template IDs when creating campaigns.',
    ],
    inputSchema: z.object({
      type: z
        .enum(['email', 'landing'])
        .optional()
        .describe('Filter by template type: email templates or landing page templates'),
    }),
    permissions: ['vulnerability.read'],
    readOnly: true,
  })
  async getPhishingTemplates(
    input: { type?: 'email' | 'landing' },
    ctx: AgentFunctionContext,
  ) {
    try {
      const templates = await this.phishingTemplatesService.findAll(ctx.workspaceId, input.type);
      return { templates, total: Array.isArray(templates) ? templates.length : 0 };
    } catch (err) {
      return { error: (err as Error).message ?? String(err) };
    }
  }

  // ---------------------------------------------------------------------------
  // MUTATING TOOLS
  // ---------------------------------------------------------------------------

  private static readonly createCampaignSchema = z.object({
    name: z.string().min(1).max(200).describe('Campaign name'),
    description: z.string().optional().describe('Campaign description'),
    target: z.string().min(1).describe('Target domain for the phishing simulation'),
    recipients: z
      .string()
      .min(1)
      .describe(
        'Semicolon-separated CSV of recipients. Each entry: email,firstName,lastName,position. ' +
          'Example: "john@acme.com,John,Doe,CFO;jane@acme.com,Jane,Smith,Developer"',
      ),
    templatePreset: z
      .enum(TemplatePresetValues)
      .describe('Email template preset to use'),
    landingPreset: z
      .enum(LandingPresetValues)
      .optional()
      .default('generic-login')
      .describe('Landing page preset for credential harvesting'),
    durationMinutes: z
      .number()
      .int()
      .min(5)
      .max(1440)
      .optional()
      .default(60)
      .describe('Campaign duration in minutes (5–1440, default 60)'),
    captureCredentials: z
      .boolean()
      .optional()
      .default(true)
      .describe('Whether to capture submitted credentials'),
    redirectURL: z
      .string()
      .optional()
      .describe('URL to redirect users to after they submit credentials'),
  });

  @AgentFunction({
    name: 'create_phishing_campaign',
    description: [
      'Create a new phishing simulation campaign in DRAFT status.',
      'The campaign will not send any emails until explicitly launched with launch_phishing_campaign.',
      'Provide recipients as semicolon-separated entries (email,firstName,lastName,position).',
      'Choose a templatePreset for the email and a landingPreset for the credential harvesting page.',
      'Available template presets: password-reset, it-helpdesk, ceo-urgent, mfa-verify,',
      'invoice-payment, shared-document, delivery-notification, hr-policy-update, security-alert, calendar-invite.',
      'Available landing presets: generic-login, o365-login, google-login, outlook-web, dropbox-login, docusign-login.',
    ],
    inputSchema: PhishingTools.createCampaignSchema,
    permissions: ['vulnerability.write'],
    readOnly: false,
    modes: [AgentMode.AGENT],
  })
  async createCampaign(
    input: z.infer<typeof PhishingTools.createCampaignSchema>,
    ctx: AgentFunctionContext,
  ) {
    try {
      const campaign = await this.phishingCampaignsService.create(input as any, ctx.workspaceId);
      return campaign;
    } catch (err) {
      return { error: (err as Error).message ?? String(err) };
    }
  }

  // ---------------------------------------------------------------------------

  private static readonly launchCampaignSchema = z.object({
    campaignId: z
      .string()
      .uuid()
      .describe('ID of the DRAFT campaign to launch. Only DRAFT campaigns can be launched.'),
  });

  @AgentFunction({
    name: 'launch_phishing_campaign',
    description: [
      'Launch a phishing simulation campaign that is currently in DRAFT status.',
      'This will start sending phishing emails to all configured recipients.',
      'The campaign must have a valid SMTP config profile in the workspace.',
      'Once launched, the campaign status changes to RUNNING and results accumulate.',
      'Use get_phishing_results to track progress after launch.',
    ],
    inputSchema: PhishingTools.launchCampaignSchema,
    permissions: ['vulnerability.write'],
    readOnly: false,
    modes: [AgentMode.AGENT],
  })
  async launchCampaign(
    input: z.infer<typeof PhishingTools.launchCampaignSchema>,
    ctx: AgentFunctionContext,
  ) {
    try {
      const result = await this.phishingCampaignsService.launch(
        input.campaignId,
        ctx.workspaceId,
      );
      return result;
    } catch (err) {
      return { error: (err as Error).message ?? String(err) };
    }
  }
}
