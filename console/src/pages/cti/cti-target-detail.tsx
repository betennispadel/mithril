import Page from '@/components/common/page';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { Link, useParams } from '@tanstack/react-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  RefreshCw,
  Shield,
  Network,
  Search,
  AlertTriangle,
  Loader2,
  Clock,
  Gauge,
  Timer,
  CheckCircle2,
  XCircle,
  Zap,
  BarChart3,
  TrendingUp,
  CalendarClock,
} from 'lucide-react';
import { axiosInstance } from '@/services/apis/axios-client';
import { toast } from 'sonner';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

interface CtiTargetDetail {
  id: string;
  value: string;
  type: string;
  label: string | null;
  source: string;
  scanSchedule: string;
  lastScanAt: string | null;
  nextScanAt: string | null;
  isEnabled: boolean;
  createdAt: string;
  scanStatus: string;
  currentJobId: string | null;
  scanPriority: number;
  consecutiveFailures: number;
  maxRetries: number;
  lastError: string | null;
  scanStartedAt: string | null;
  avgScanDurationMs: number;
  totalScanCount: number;
  successfulScanCount: number;
  stats: {
    totalAssets: number;
    assetsByType: { type: string; count: string }[];
    totalFindings: number;
    findingsBySeverity: { severity: string; count: string }[];
    totalInvestigations: number;
  };
}

interface Finding {
  id: string;
  name: string;
  severity: string;
  description: string;
  tags: string[];
  matchedAt: string;
  createdAt: string;
}

interface CtiAsset {
  id: string;
  value: string;
  type: string;
  confidence: number;
  threatScore: number;
  source: string | null;
  lastSeenAt: string;
}

const severityColors: Record<string, string> = {
  critical: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300',
  high: 'bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300',
  medium: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300',
  low: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
  info: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
};

const typeColors: Record<string, string> = {
  DOMAIN: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
  IP: 'bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300',
  EMAIL: 'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300',
  KEYWORD: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300',
  CRYPTO_WALLET: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300',
  ORGANIZATION: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300',
  THREAT_ACTOR: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300',
};

const SCHEDULE_OPTIONS = [
  { value: 'disabled', label: 'Manual Only' },
  { value: 'every_30m', label: 'Every 30 min' },
  { value: 'every_1h', label: 'Hourly' },
  { value: 'every_3h', label: 'Every 3 hours' },
  { value: 'every_6h', label: 'Every 6 hours' },
  { value: 'every_12h', label: 'Every 12 hours' },
  { value: 'daily', label: 'Daily' },
  { value: 'every_3d', label: 'Every 3 days' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: 'Biweekly' },
  { value: 'monthly', label: 'Monthly' },
];

const PRIORITY_LEVELS = [
  { value: 1, label: 'Lowest' },
  { value: 3, label: 'Low' },
  { value: 5, label: 'Normal' },
  { value: 7, label: 'High' },
  { value: 10, label: 'Critical' },
];

function formatDuration(ms: number): string {
  if (ms <= 0) return '-';
  if (ms < 60000) return `${Math.round(ms / 1000)}s`;
  return `${Math.round(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`;
}

function StatCard({
  icon: Icon,
  label,
  value,
  color,
  sub,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | number;
  color: string;
  sub?: string;
}) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className={`size-4 ${color}`} />
        <span className="text-xs font-medium uppercase tracking-wider">{label}</span>
      </div>
      <span className={`mt-2 block text-2xl font-bold ${color}`}>{value}</span>
      {sub && <span className="text-[10px] text-muted-foreground">{sub}</span>}
    </div>
  );
}

export default function CtiTargetDetailPage() {
  const { targetId } = useParams({ from: '/_authed/cti/$targetId' });
  const queryClient = useQueryClient();

  const { data: target, isLoading } = useQuery({
    queryKey: ['cti-target', targetId],
    queryFn: async () => {
      const res = await axiosInstance.get<CtiTargetDetail>(`/api/cti-targets/${targetId}`);
      return res as unknown as CtiTargetDetail;
    },
    refetchInterval: (query) => {
      const status = (query.state.data as CtiTargetDetail | undefined)?.scanStatus;
      return status === 'pending' || status === 'scanning' ? 3000 : false;
    },
  });

  const { data: findingsData } = useQuery({
    queryKey: ['cti-target-findings', targetId],
    queryFn: async () => {
      const res = await axiosInstance.get<{ items: Finding[]; total: number }>(`/api/cti-targets/${targetId}/findings`);
      return res as unknown as { items: Finding[]; total: number };
    },
    enabled: !!target,
  });

  const { data: assetsData } = useQuery({
    queryKey: ['cti-target-assets', targetId],
    queryFn: async () => {
      const res = await axiosInstance.get<{ items: CtiAsset[]; total: number }>(`/api/cti-assets?ctiTargetId=${targetId}`);
      return res as unknown as { items: CtiAsset[]; total: number };
    },
    enabled: !!target,
  });

  const rescanMutation = useMutation({
    mutationFn: () => axiosInstance.post(`/api/cti-targets/${targetId}/scan`),
    onSuccess: () => {
      toast.success('Re-scan triggered');
      queryClient.invalidateQueries({ queryKey: ['cti-target', targetId] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: any) => axiosInstance.patch(`/api/cti-targets/${targetId}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cti-target', targetId] });
      toast.success('Target updated');
    },
  });

  if (isLoading || !target) {
    return (
      <Page title="CTI Target">
        <div className="flex items-center justify-center py-20 text-muted-foreground">
          <Loader2 className="mr-2 size-5 animate-spin" /> Loading...
        </div>
      </Page>
    );
  }

  const findings = findingsData?.items ?? [];
  const assets = assetsData?.items ?? [];
  const stats = target.stats;
  const successRate = target.totalScanCount > 0
    ? Math.round((target.successfulScanCount / target.totalScanCount) * 100)
    : null;
  const isPaused = target.consecutiveFailures >= target.maxRetries;

  return (
    <Page
      title={
        <div className="flex items-center gap-3">
          <Link to="/cti">
            <Button variant="ghost" size="icon" className="size-8">
              <ArrowLeft className="size-4" />
            </Button>
          </Link>
          <span className="font-mono">{target.label || target.value}</span>
          <Badge variant="outline" className={typeColors[target.type] ?? ''}>
            {target.type}
          </Badge>
          {isPaused && (
            <Badge variant="destructive" className="text-[10px]">
              PAUSED
            </Badge>
          )}
        </div>
      }
      permission="vulnerability.read"
      action={
        <Button
          onClick={() => rescanMutation.mutate()}
          disabled={rescanMutation.isPending || target.scanStatus === 'pending' || target.scanStatus === 'scanning'}
        >
          <RefreshCw className={`mr-1.5 size-4 ${target.scanStatus === 'scanning' ? 'animate-spin' : ''}`} />
          {target.scanStatus === 'pending' ? 'Queued...' : target.scanStatus === 'scanning' ? 'Scanning...' : rescanMutation.isPending ? 'Starting...' : 'Re-scan'}
        </Button>
      }
    >
      {/* Stats Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <StatCard
          icon={AlertTriangle}
          label="Findings"
          value={stats.totalFindings}
          color="text-red-600 dark:text-red-400"
        />
        <StatCard
          icon={Network}
          label="Assets"
          value={stats.totalAssets}
          color="text-blue-600 dark:text-blue-400"
        />
        <StatCard
          icon={BarChart3}
          label="Scans"
          value={target.totalScanCount}
          color="text-purple-600 dark:text-purple-400"
          sub={successRate !== null ? `${successRate}% success` : undefined}
        />
        <StatCard
          icon={Timer}
          label="Avg Duration"
          value={formatDuration(target.avgScanDurationMs)}
          color="text-green-600 dark:text-green-400"
        />
        <StatCard
          icon={Search}
          label="Investigations"
          value={stats.totalInvestigations}
          color="text-indigo-600 dark:text-indigo-400"
        />
      </div>

      {/* Scan Progress / Error */}
      {(target.scanStatus === 'pending' || target.scanStatus === 'scanning') && (
        <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/30">
          <div className="flex items-center gap-3">
            <Loader2 className="size-5 animate-spin text-blue-600 dark:text-blue-400" />
            <div className="flex-1">
              <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                {target.scanStatus === 'pending' ? 'Scan queued...' : 'Scanning in progress...'}
              </p>
              <p className="mt-0.5 text-xs text-blue-700 dark:text-blue-300">
                {target.scanStatus === 'pending'
                  ? 'Waiting for available worker to start the scan.'
                  : 'Collecting threat intelligence from multiple sources.'}
                {target.avgScanDurationMs > 0 && ` Estimated: ${formatDuration(target.avgScanDurationMs)}`}
              </p>
            </div>
          </div>
          <Progress value={target.scanStatus === 'pending' ? 10 : undefined} className="mt-3 h-1.5" />
        </div>
      )}

      {target.scanStatus === 'failed' && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950/30">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-red-900 dark:text-red-100">
                Last scan failed
                {isPaused && ' — Scheduled scans paused'}
              </p>
              <p className="mt-0.5 text-xs text-red-700 dark:text-red-300">
                {target.lastError || 'Unknown error'}
              </p>
              <p className="mt-1 text-[10px] text-red-600/70 dark:text-red-400/70">
                Consecutive failures: {target.consecutiveFailures}/{target.maxRetries}
              </p>
            </div>
            {isPaused && (
              <Button
                size="sm"
                variant="outline"
                className="border-red-300 text-red-700"
                onClick={() => rescanMutation.mutate()}
              >
                <RefreshCw className="mr-1 size-3" />
                Retry Now
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Tabs */}
      <Tabs defaultValue="findings" className="mt-6">
        <TabsList>
          <TabsTrigger value="findings">Findings ({stats.totalFindings})</TabsTrigger>
          <TabsTrigger value="assets">Assets ({stats.totalAssets})</TabsTrigger>
          <TabsTrigger value="scheduler">Scheduler</TabsTrigger>
          <TabsTrigger value="overview">Overview</TabsTrigger>
        </TabsList>

        {/* Findings Tab */}
        <TabsContent value="findings" className="mt-4">
          {findings.length === 0 ? (
            <div className="rounded-lg border border-dashed bg-muted/30 p-8 text-center text-sm text-muted-foreground">
              No findings yet. Trigger a scan to start collecting intelligence.
            </div>
          ) : (
            <div className="space-y-2">
              {findings.map((f) => (
                <div key={f.id} className="flex items-start gap-3 rounded-lg border px-4 py-3">
                  <Badge variant="outline" className={`mt-0.5 shrink-0 ${severityColors[f.severity] ?? ''}`}>
                    {f.severity}
                  </Badge>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{f.name}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {f.matchedAt} — {f.description}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {f.tags?.map((tag) => (
                        <span key={tag} className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {new Date(f.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Assets Tab */}
        <TabsContent value="assets" className="mt-4">
          {assets.length === 0 ? (
            <div className="rounded-lg border border-dashed bg-muted/30 p-8 text-center text-sm text-muted-foreground">
              No assets discovered yet.
            </div>
          ) : (
            <div className="rounded-lg border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-2 text-left font-medium">Value</th>
                    <th className="px-4 py-2 text-left font-medium">Type</th>
                    <th className="px-4 py-2 text-left font-medium">Threat</th>
                    <th className="px-4 py-2 text-left font-medium">Source</th>
                    <th className="px-4 py-2 text-left font-medium">Last Seen</th>
                  </tr>
                </thead>
                <tbody>
                  {assets.map((a) => (
                    <tr key={a.id} className="border-b last:border-0">
                      <td className="px-4 py-2 font-mono text-xs">
                        <Link
                          to="/cti/assets/$assetId"
                          params={{ assetId: a.id }}
                          className="text-primary hover:underline"
                        >
                          {a.value}
                        </Link>
                      </td>
                      <td className="px-4 py-2">
                        <Badge variant="outline">{a.type}</Badge>
                      </td>
                      <td className="px-4 py-2">
                        <span className={cn(
                          'font-bold',
                          a.threatScore >= 80 ? 'text-red-600' :
                          a.threatScore >= 60 ? 'text-orange-600' :
                          a.threatScore >= 40 ? 'text-yellow-600' : 'text-gray-500',
                        )}>
                          {a.threatScore}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-muted-foreground">{a.source ?? '-'}</td>
                      <td className="px-4 py-2 text-muted-foreground">
                        {new Date(a.lastSeenAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        {/* Scheduler Tab (NEW) */}
        <TabsContent value="scheduler" className="mt-4">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Scheduler Config */}
            <Card>
              <CardContent className="space-y-4 p-5">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <Clock className="size-4" />
                  Schedule Configuration
                </h3>
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs text-muted-foreground">Scan Schedule</label>
                    <Select
                      value={target.scanSchedule}
                      onValueChange={(v) => updateMutation.mutate({ scanSchedule: v })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {SCHEDULE_OPTIONS.map((s) => (
                          <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-muted-foreground">Priority (1-10)</label>
                    <Select
                      value={String(target.scanPriority)}
                      onValueChange={(v) => updateMutation.mutate({ scanPriority: Number(v) })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PRIORITY_LEVELS.map((p) => (
                          <SelectItem key={p.value} value={String(p.value)}>
                            {p.label} ({p.value})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-muted-foreground">Max Retries</label>
                    <Select
                      value={String(target.maxRetries)}
                      onValueChange={(v) => updateMutation.mutate({ maxRetries: Number(v) })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[1, 2, 3, 5, 7, 10].map((n) => (
                          <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-muted-foreground">Enabled</label>
                    <Button
                      variant={target.isEnabled ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => updateMutation.mutate({ isEnabled: !target.isEnabled })}
                    >
                      {target.isEnabled ? 'Active' : 'Disabled'}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Scan Statistics */}
            <Card>
              <CardContent className="space-y-3 p-5">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <BarChart3 className="size-4" />
                  Scan Statistics
                </h3>
                <dl className="space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <dt className="flex items-center gap-1.5 text-muted-foreground">
                      <BarChart3 className="size-3" /> Total Scans
                    </dt>
                    <dd className="font-medium">{target.totalScanCount}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="flex items-center gap-1.5 text-muted-foreground">
                      <CheckCircle2 className="size-3" /> Successful
                    </dt>
                    <dd className="font-medium text-green-600">{target.successfulScanCount}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="flex items-center gap-1.5 text-muted-foreground">
                      <TrendingUp className="size-3" /> Success Rate
                    </dt>
                    <dd className={cn('font-medium', (successRate ?? 0) >= 80 ? 'text-green-600' : (successRate ?? 0) >= 50 ? 'text-orange-500' : 'text-red-500')}>
                      {successRate !== null ? `${successRate}%` : '-'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="flex items-center gap-1.5 text-muted-foreground">
                      <Timer className="size-3" /> Avg Duration
                    </dt>
                    <dd className="font-medium">{formatDuration(target.avgScanDurationMs)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="flex items-center gap-1.5 text-muted-foreground">
                      <XCircle className="size-3" /> Consecutive Failures
                    </dt>
                    <dd className={cn('font-medium', target.consecutiveFailures > 0 ? 'text-red-500' : '')}>
                      {target.consecutiveFailures}/{target.maxRetries}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="flex items-center gap-1.5 text-muted-foreground">
                      <CalendarClock className="size-3" /> Last Scan
                    </dt>
                    <dd className="font-medium">
                      {target.lastScanAt ? new Date(target.lastScanAt).toLocaleString() : 'Never'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="flex items-center gap-1.5 text-muted-foreground">
                      <Clock className="size-3" /> Next Scan
                    </dt>
                    <dd className="font-medium">
                      {target.nextScanAt ? new Date(target.nextScanAt).toLocaleString() : '-'}
                    </dd>
                  </div>
                </dl>

                {target.lastError && (
                  <div className="mt-3 rounded border border-red-200 bg-red-50 p-2.5 dark:border-red-900 dark:bg-red-950/30">
                    <p className="text-[10px] font-medium text-red-700 dark:text-red-300">Last Error</p>
                    <p className="mt-0.5 text-xs text-red-600 dark:text-red-400">{target.lastError}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Overview Tab */}
        <TabsContent value="overview" className="mt-4">
          <div className="grid grid-cols-2 gap-6">
            <div className="rounded-lg border bg-card p-6">
              <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Target Information
              </h3>
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Value</dt>
                  <dd className="font-mono">{target.value}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Type</dt>
                  <dd>{target.type}</dd>
                </div>
                {target.label && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Label</dt>
                    <dd>{target.label}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Source</dt>
                  <dd>{target.source}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Created</dt>
                  <dd>{new Date(target.createdAt).toLocaleString()}</dd>
                </div>
              </dl>
            </div>

            <div className="rounded-lg border bg-card p-6">
              <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Findings by Severity
              </h3>
              {stats.findingsBySeverity.length === 0 ? (
                <p className="text-sm text-muted-foreground">No findings yet</p>
              ) : (
                <div className="space-y-3">
                  {['critical', 'high', 'medium', 'low', 'info'].map((sev) => {
                    const item = stats.findingsBySeverity.find((s) => s.severity === sev);
                    const count = item ? parseInt(item.count, 10) : 0;
                    if (count === 0) return null;
                    const maxCount = Math.max(...stats.findingsBySeverity.map((s) => parseInt(s.count, 10)));
                    return (
                      <div key={sev} className="flex items-center gap-3">
                        <Badge variant="outline" className={`w-16 justify-center ${severityColors[sev]}`}>
                          {sev}
                        </Badge>
                        <div className="flex-1">
                          <div className="h-5 overflow-hidden rounded bg-muted">
                            <div
                              className={cn(
                                'h-full rounded',
                                sev === 'critical' ? 'bg-red-500' :
                                sev === 'high' ? 'bg-orange-500' :
                                sev === 'medium' ? 'bg-yellow-500' :
                                sev === 'low' ? 'bg-blue-500' : 'bg-gray-400',
                              )}
                              style={{ width: `${Math.max((count / maxCount) * 100, 5)}%` }}
                            />
                          </div>
                        </div>
                        <span className="w-8 text-right text-sm font-medium">{count}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="col-span-2 rounded-lg border bg-card p-6">
              <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Assets by Type
              </h3>
              {stats.assetsByType.length === 0 ? (
                <p className="text-sm text-muted-foreground">No assets discovered yet</p>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {stats.assetsByType.map((a) => (
                    <div key={a.type} className="rounded-lg border px-4 py-2 text-center">
                      <span className="text-2xl font-bold">{a.count}</span>
                      <span className="ml-1 text-xs text-muted-foreground">{a.type}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </Page>
  );
}
