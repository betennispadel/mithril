import Page from '@/components/common/page';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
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
import { Link, useNavigate } from '@tanstack/react-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  RefreshCw,
  Trash2,
  Crosshair,
  Loader2,
  Clock,
  AlertTriangle,
  Gauge,
  CheckCircle2,
  XCircle,
  Timer,
  BarChart3,
  ArrowUpDown,
} from 'lucide-react';
import { axiosInstance } from '@/services/apis/axios-client';
import { toast } from 'sonner';
import { useWorkspaceSelector } from '@/hooks/useWorkspaceSelector';
import CreateWorkspace from '@/pages/workspaces/create-workspace';
import { cn } from '@/lib/utils';
import { useState } from 'react';

interface CtiTarget {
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
  scanPriority: number;
  consecutiveFailures: number;
  maxRetries: number;
  lastError: string | null;
  avgScanDurationMs: number;
  totalScanCount: number;
  successfulScanCount: number;
}

const typeColors: Record<string, string> = {
  DOMAIN: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
  IP: 'bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300',
  EMAIL: 'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300',
  USERNAME: 'bg-pink-100 text-pink-700 dark:bg-pink-900 dark:text-pink-300',
  KEYWORD: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300',
  CRYPTO_WALLET: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300',
  ORGANIZATION: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300',
  THREAT_ACTOR: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300',
  FILE_HASH: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  CVE: 'bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300',
  TELEGRAM_CHANNEL: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900 dark:text-cyan-300',
  URL: 'bg-teal-100 text-teal-700 dark:bg-teal-900 dark:text-teal-300',
  ONION: 'bg-violet-100 text-violet-700 dark:bg-violet-900 dark:text-violet-300',
  ASN: 'bg-lime-100 text-lime-700 dark:bg-lime-900 dark:text-lime-300',
  PHONE: 'bg-rose-100 text-rose-700 dark:bg-rose-900 dark:text-rose-300',
  APP_PACKAGE: 'bg-sky-100 text-sky-700 dark:bg-sky-900 dark:text-sky-300',
};

const statusConfig: Record<string, { icon: typeof CheckCircle2; color: string; label: string }> = {
  idle: { icon: Clock, color: 'text-gray-400', label: 'Idle' },
  pending: { icon: Loader2, color: 'text-blue-500 animate-spin', label: 'Queued' },
  scanning: { icon: RefreshCw, color: 'text-blue-500 animate-spin', label: 'Scanning' },
  completed: { icon: CheckCircle2, color: 'text-green-500', label: 'Completed' },
  failed: { icon: XCircle, color: 'text-red-500', label: 'Failed' },
};

const SCHEDULE_OPTIONS = [
  { value: 'disabled', label: 'Manual' },
  { value: 'every_30m', label: '30m' },
  { value: 'every_1h', label: '1h' },
  { value: 'every_3h', label: '3h' },
  { value: 'every_6h', label: '6h' },
  { value: 'every_12h', label: '12h' },
  { value: 'daily', label: 'Daily' },
  { value: 'every_3d', label: '3d' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: '2w' },
  { value: 'monthly', label: 'Monthly' },
];

function formatDuration(ms: number): string {
  if (ms <= 0) return '-';
  if (ms < 60000) return `${Math.round(ms / 1000)}s`;
  return `${Math.round(ms / 60000)}m`;
}

function formatTimeAgo(date: string | null): string {
  if (!date) return 'Never';
  const diff = Date.now() - new Date(date).getTime();
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.round(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.round(diff / 3600000)}h ago`;
  return `${Math.round(diff / 86400000)}d ago`;
}

function formatTimeUntil(date: string | null): string {
  if (!date) return '-';
  const diff = new Date(date).getTime() - Date.now();
  if (diff <= 0) return 'Due now';
  if (diff < 60000) return 'Soon';
  if (diff < 3600000) return `in ${Math.round(diff / 60000)}m`;
  if (diff < 86400000) return `in ${Math.round(diff / 3600000)}h`;
  return `in ${Math.round(diff / 86400000)}d`;
}

function PriorityBadge({ value }: { value: number }) {
  const color =
    value >= 8 ? 'text-red-600 bg-red-50 dark:bg-red-950' :
    value >= 6 ? 'text-orange-600 bg-orange-50 dark:bg-orange-950' :
    value >= 4 ? 'text-green-600 bg-green-50 dark:bg-green-950' :
    'text-gray-500 bg-gray-50 dark:bg-gray-900';
  return (
    <span className={cn('inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold', color)}>
      <Gauge className="size-2.5" />
      {value}
    </span>
  );
}

export default function CtiTargetsPage() {
  const { workspaces } = useWorkspaceSelector();
  const hasWorkspace = workspaces.length > 0;
  const queryClient = useQueryClient();
  const [sortBy, setSortBy] = useState<'createdAt' | 'scanPriority' | 'nextScanAt'>('createdAt');

  const { data, isLoading } = useQuery({
    queryKey: ['cti-targets'],
    queryFn: async () => {
      const res = await axiosInstance.get<{ items: CtiTarget[]; total: number }>('/api/cti-targets?pageSize=100');
      return res as unknown as { items: CtiTarget[]; total: number };
    },
    enabled: hasWorkspace,
    refetchInterval: (query) => {
      const items = (query.state.data as { items: CtiTarget[] } | undefined)?.items;
      const anyScanning = items?.some((t: CtiTarget) => t.scanStatus === 'pending' || t.scanStatus === 'scanning');
      return anyScanning ? 3000 : 15000;
    },
  });

  const { data: schedulerStats } = useQuery({
    queryKey: ['cti-scheduler-stats'],
    queryFn: async () => {
      const res = await axiosInstance.get('/api/cti-targets/scheduler');
      return res as any;
    },
    enabled: hasWorkspace,
    refetchInterval: 30000,
  });

  const rescanMutation = useMutation({
    mutationFn: (id: string) => axiosInstance.post(`/api/cti-targets/${id}/scan`),
    onSuccess: () => {
      toast.success('Scan triggered');
      queryClient.invalidateQueries({ queryKey: ['cti-targets'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => axiosInstance.delete(`/api/cti-targets/${id}`),
    onSuccess: () => {
      toast.success('Target deleted');
      queryClient.invalidateQueries({ queryKey: ['cti-targets'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      axiosInstance.patch(`/api/cti-targets/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cti-targets'] });
    },
  });

  if (!hasWorkspace) {
    return (
      <Page title="CTI Targets" permission="vulnerability.read">
        <CreateWorkspace />
      </Page>
    );
  }

  const targets = data?.items ?? [];
  const sorted = [...targets].sort((a, b) => {
    if (sortBy === 'scanPriority') return b.scanPriority - a.scanPriority;
    if (sortBy === 'nextScanAt') {
      if (!a.nextScanAt) return 1;
      if (!b.nextScanAt) return -1;
      return new Date(a.nextScanAt).getTime() - new Date(b.nextScanAt).getTime();
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const stats = schedulerStats;

  return (
    <Page
      title="CTI Targets"
      subtitle="Manage threat intelligence targets for automated scanning"
      permission="vulnerability.read"
      action={
        <Link to="/cti/start-discovery">
          <Button>
            <Plus className="mr-1.5 size-4" />
            Start Discovery
          </Button>
        </Link>
      }
    >
      {/* Scheduler Stats Bar */}
      {stats && (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Card>
            <CardContent className="flex items-center gap-2.5 p-3">
              <BarChart3 className="size-4 text-blue-500" />
              <div>
                <p className="text-lg font-bold">{stats.totalScansCompleted ?? 0}</p>
                <p className="text-[10px] text-muted-foreground">Total Scans</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-2.5 p-3">
              <CheckCircle2 className="size-4 text-green-500" />
              <div>
                <p className="text-lg font-bold">{stats.successRate ?? 0}%</p>
                <p className="text-[10px] text-muted-foreground">Success Rate</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-2.5 p-3">
              <Timer className="size-4 text-purple-500" />
              <div>
                <p className="text-lg font-bold">{formatDuration(stats.avgScanDurationMs ?? 0)}</p>
                <p className="text-[10px] text-muted-foreground">Avg Duration</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-2.5 p-3">
              <AlertTriangle className="size-4 text-orange-500" />
              <div>
                <p className="text-lg font-bold">{stats.failedTargets ?? 0}</p>
                <p className="text-[10px] text-muted-foreground">Failed</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-2.5 p-3">
              <XCircle className="size-4 text-red-500" />
              <div>
                <p className="text-lg font-bold">{stats.pausedByFailure ?? 0}</p>
                <p className="text-[10px] text-muted-foreground">Paused</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground">
          <Loader2 className="mr-2 size-5 animate-spin" /> Loading...
        </div>
      ) : targets.length === 0 ? (
        <div className="rounded-lg border border-dashed bg-muted/30 p-12 text-center">
          <Crosshair className="mx-auto mb-3 size-10 text-muted-foreground/40" />
          <p className="text-lg font-medium">No CTI targets yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Start a discovery to begin monitoring domains, emails, keywords,
            and other threat intelligence targets.
          </p>
          <Link to="/cti/start-discovery">
            <Button className="mt-4">
              <Plus className="mr-1.5 size-4" />
              Start Discovery
            </Button>
          </Link>
        </div>
      ) : (
        <>
          {/* Sort controls */}
          <div className="mb-3 flex items-center gap-2">
            <ArrowUpDown className="size-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Sort:</span>
            {(['createdAt', 'scanPriority', 'nextScanAt'] as const).map((s) => (
              <Button
                key={s}
                variant={sortBy === s ? 'secondary' : 'ghost'}
                size="sm"
                className="h-6 text-xs"
                onClick={() => setSortBy(s)}
              >
                {s === 'createdAt' ? 'Recent' : s === 'scanPriority' ? 'Priority' : 'Next Scan'}
              </Button>
            ))}
          </div>

          <div className="rounded-lg border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-3 py-2.5 text-left text-xs font-medium">Target</th>
                  <th className="px-3 py-2.5 text-left text-xs font-medium">Type</th>
                  <th className="px-3 py-2.5 text-center text-xs font-medium">Priority</th>
                  <th className="px-3 py-2.5 text-left text-xs font-medium">Schedule</th>
                  <th className="px-3 py-2.5 text-left text-xs font-medium">Status</th>
                  <th className="px-3 py-2.5 text-left text-xs font-medium">Last Scan</th>
                  <th className="px-3 py-2.5 text-left text-xs font-medium">Next Scan</th>
                  <th className="px-3 py-2.5 text-center text-xs font-medium">Scans</th>
                  <th className="w-24 px-3 py-2.5 text-right text-xs font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                <TooltipProvider>
                  {sorted.map((t) => {
                    const sc = statusConfig[t.scanStatus] ?? statusConfig.idle;
                    const StatusIcon = sc.icon;
                    const isPaused = t.consecutiveFailures >= t.maxRetries;
                    const successRate = t.totalScanCount > 0
                      ? Math.round((t.successfulScanCount / t.totalScanCount) * 100)
                      : null;

                    return (
                      <tr key={t.id} className={cn('border-b last:border-0', isPaused && 'bg-red-50/50 dark:bg-red-950/10')}>
                        <td className="px-3 py-2.5">
                          <Link
                            to="/cti/$targetId"
                            params={{ targetId: t.id }}
                            className="font-medium text-primary hover:underline"
                          >
                            {t.label || t.value}
                          </Link>
                          {t.label && (
                            <p className="truncate font-mono text-[10px] text-muted-foreground">{t.value}</p>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge variant="outline" className={cn('text-[10px]', typeColors[t.type] ?? '')}>
                            {t.type}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <PriorityBadge value={t.scanPriority} />
                        </td>
                        <td className="px-3 py-2.5">
                          <Select
                            value={t.scanSchedule}
                            onValueChange={(v) => updateMutation.mutate({ id: t.id, data: { scanSchedule: v } })}
                          >
                            <SelectTrigger className="h-7 w-[90px] text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {SCHEDULE_OPTIONS.map((s) => (
                                <SelectItem key={s.value} value={s.value}>
                                  {s.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="px-3 py-2.5">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className="flex items-center gap-1.5">
                                <StatusIcon className={cn('size-3.5', sc.color)} />
                                <span className="text-xs">{sc.label}</span>
                                {t.consecutiveFailures > 0 && (
                                  <span className="text-[10px] text-red-500">
                                    ({t.consecutiveFailures}/{t.maxRetries})
                                  </span>
                                )}
                              </div>
                            </TooltipTrigger>
                            {t.lastError && (
                              <TooltipContent side="bottom" className="max-w-xs">
                                <p className="text-xs">{t.lastError}</p>
                              </TooltipContent>
                            )}
                          </Tooltip>
                        </td>
                        <td className="px-3 py-2.5 text-xs text-muted-foreground">
                          <Tooltip>
                            <TooltipTrigger>{formatTimeAgo(t.lastScanAt)}</TooltipTrigger>
                            <TooltipContent>
                              {t.lastScanAt ? new Date(t.lastScanAt).toLocaleString() : 'Never scanned'}
                              {t.avgScanDurationMs > 0 && ` (avg: ${formatDuration(t.avgScanDurationMs)})`}
                            </TooltipContent>
                          </Tooltip>
                        </td>
                        <td className="px-3 py-2.5 text-xs text-muted-foreground">
                          {t.scanSchedule === 'disabled' ? (
                            <span className="text-gray-400">-</span>
                          ) : (
                            formatTimeUntil(t.nextScanAt)
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <Tooltip>
                            <TooltipTrigger>
                              <span className="text-xs font-medium">
                                {t.totalScanCount}
                              </span>
                              {successRate !== null && (
                                <span className={cn(
                                  'ml-1 text-[10px]',
                                  successRate >= 80 ? 'text-green-500' :
                                  successRate >= 50 ? 'text-orange-500' : 'text-red-500',
                                )}>
                                  ({successRate}%)
                                </span>
                              )}
                            </TooltipTrigger>
                            <TooltipContent>
                              {t.successfulScanCount}/{t.totalScanCount} successful
                            </TooltipContent>
                          </Tooltip>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-7"
                              onClick={() => rescanMutation.mutate(t.id)}
                              disabled={rescanMutation.isPending || t.scanStatus === 'pending' || t.scanStatus === 'scanning'}
                            >
                              <RefreshCw className={cn('size-3.5', (t.scanStatus === 'pending' || t.scanStatus === 'scanning') && 'animate-spin')} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-7 text-destructive"
                              onClick={() => deleteMutation.mutate(t.id)}
                              disabled={deleteMutation.isPending}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </TooltipProvider>
              </tbody>
            </table>
          </div>
        </>
      )}
    </Page>
  );
}
