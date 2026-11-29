import { axiosInstance } from '@/services/apis/axios-client';

export interface PhishingCampaign {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  target: string;
  recipients: string;
  recipientCount: number;
  templatePreset: string;
  customSubject: string | null;
  customHTML: string | null;
  landingPreset: string;
  durationMinutes: number;
  captureCredentials: boolean;
  capturePasswords: boolean;
  redirectURL: string | null;
  status: 'draft' | 'running' | 'completed' | 'failed';
  jobId: string | null;
  configProfileId: string | null;
  launchedAt: string | null;
  completedAt: string | null;
  emailsSent: number;
  emailsOpened: number;
  linksClicked: number;
  credsSubmitted: number;
  emailsReported: number;
  createdAt: string;
  updatedAt: string;
}

export interface PhishingFinding {
  id: string;
  name: string;
  severity: string;
  description: string;
  tags: string[];
  matchedAt: string;
  createdAt: string;
}

export interface PhishingTemplateItem {
  id: string;
  name: string;
  type: 'email' | 'landing';
  subject: string | null;
  html: string;
  description: string | null;
  clonedFrom: string | null;
  createdAt: string;
}

export interface CreateCampaignPayload {
  name: string;
  description?: string;
  target: string;
  recipients: string;
  templatePreset?: string;
  customSubject?: string;
  customHTML?: string;
  landingPreset?: string;
  durationMinutes?: number;
  captureCredentials?: boolean;
  capturePasswords?: boolean;
  redirectURL?: string;
  configProfileId?: string;
}

// ── Campaigns ────────────────────────────────────────────────────────────────

export async function getPhishingCampaigns(params?: {
  status?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ items: PhishingCampaign[]; total: number }> {
  return axiosInstance.get('/api/phishing-campaigns', { params });
}

export async function getPhishingCampaign(
  id: string,
): Promise<PhishingCampaign> {
  return axiosInstance.get(`/api/phishing-campaigns/${id}`);
}

export async function createPhishingCampaign(
  data: CreateCampaignPayload,
): Promise<PhishingCampaign> {
  return axiosInstance.post('/api/phishing-campaigns', data);
}

export async function launchPhishingCampaign(
  id: string,
): Promise<PhishingCampaign> {
  return axiosInstance.post(`/api/phishing-campaigns/${id}/launch`);
}

export async function getPhishingCampaignResults(
  id: string,
): Promise<{ campaign: PhishingCampaign; findings: PhishingFinding[] }> {
  return axiosInstance.get(`/api/phishing-campaigns/${id}/results`);
}

export async function deletePhishingCampaign(id: string): Promise<void> {
  return axiosInstance.delete(`/api/phishing-campaigns/${id}`);
}

// ── Templates ────────────────────────────────────────────────────────────────

export async function getPhishingTemplates(
  type?: 'email' | 'landing',
): Promise<PhishingTemplateItem[]> {
  return axiosInstance.get('/api/phishing-templates', {
    params: type ? { type } : undefined,
  });
}

export async function savePhishingTemplate(data: {
  name: string;
  type: 'email' | 'landing';
  subject?: string;
  html: string;
  description?: string;
  clonedFrom?: string;
}): Promise<PhishingTemplateItem> {
  return axiosInstance.post('/api/phishing-templates', data);
}

export async function updatePhishingTemplate(
  id: string,
  data: { name?: string; subject?: string; html?: string; description?: string },
): Promise<PhishingTemplateItem> {
  return axiosInstance.patch(`/api/phishing-templates/${id}`, data);
}

export async function deletePhishingTemplate(id: string): Promise<void> {
  return axiosInstance.delete(`/api/phishing-templates/${id}`);
}

// ── Config Profiles ─────────────────────────────────────────────────────────

export interface ConfigProfile {
  id: string;
  name: string;
  config: Record<string, any>;
  isDefault: boolean;
}

export async function getImperiusConfigProfiles(): Promise<ConfigProfile[]> {
  // Get installed tools, find imperius, then fetch its config profiles
  const resp: any = await axiosInstance.get('/api/tools/installed');
  const tools = Array.isArray(resp) ? resp : resp?.items ?? resp?.data ?? [];
  const tool = tools.find((t: any) => t.slug === 'imperius' || t.name === 'imperius');
  if (!tool) return [];
  const profiles: any = await axiosInstance.get(`/api/tools/${tool.id}/config-profiles`);
  return Array.isArray(profiles) ? profiles : profiles?.items ?? profiles?.data ?? [];
}
