import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import {
  useRootControllerGetLatestVersion,
  useRootControllerGetMetadata,
  type GetVersionDto,
} from '@/services/apis/gen/queries';
import { formatDate as formatLocalDate } from '@/lib/date-locale';
import {
  CircleAlert,
  CircleArrowUp,
  CircleCheck,
  Globe,
  Server,
  Shield,
  Cpu,
  Lock,
} from 'lucide-react';
import { useT } from '@/lib/i18n-dictionary';

const formatDate = (value: string | null) =>
  value ? formatLocalDate(value, 'MMM d, yyyy') : null;

export default function GetAboutProject() {
  const t = useT();
  const { data, isLoading, isError } = useRootControllerGetLatestVersion();
  const { data: metadata } = useRootControllerGetMetadata();

  return (
    <div className="flex flex-col gap-5">
      {/* Hero card */}
      <Card className="overflow-hidden py-0">
        <div className="bg-gradient-to-br from-primary/10 via-transparent to-primary/5 p-8">
          <div className="flex items-center gap-5">
            <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-primary shadow-lg">
              <Shield className="size-8 text-primary-foreground" />
            </div>
            <div className="min-w-0 space-y-1">
              <h3 className="text-2xl font-bold tracking-tight">Mithril</h3>
              <p className="text-sm text-muted-foreground">
                Security Platform
              </p>
            </div>
          </div>
        </div>
        <CardContent className="p-6">
          {isLoading ? (
            <Skeleton className="h-16 w-full rounded-lg" />
          ) : (
            <VersionStatus data={isError ? undefined : data} />
          )}
        </CardContent>
      </Card>

      {/* Platform capabilities */}
      <Card className="py-0">
        <CardContent className="p-6">
          <h4 className="mb-4 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
            Platform Capabilities
          </h4>
          <div className="grid gap-3 sm:grid-cols-2">
            <CapabilityCard
              icon={<Globe className="size-4" />}
              title="Attack Surface Management"
              description="Discover and monitor your external attack surface"
            />
            <CapabilityCard
              icon={<Shield className="size-4" />}
              title="Vulnerability Assessment"
              description="Identify and prioritize security vulnerabilities"
            />
            <CapabilityCard
              icon={<Cpu className="size-4" />}
              title="Threat Intelligence"
              description="Cyber threat intelligence and actor tracking"
            />
            <CapabilityCard
              icon={<Lock className="size-4" />}
              title="Security Automation"
              description="Automated scanning, reporting and workflows"
            />
          </div>
        </CardContent>
      </Card>

      {/* System info */}
      <Card className="py-0">
        <CardContent className="p-6">
          <h4 className="mb-4 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
            System Information
          </h4>
          <div className="space-y-3">
            <InfoRow icon={<Server className="size-3.5" />} label="Platform" value="Mithril Security Platform" />
            <InfoRow icon={<Shield className="size-3.5" />} label="Version" value={data?.currentVersion ?? 'N/A'} />
            <InfoRow icon={<Globe className="size-3.5" />} label="Environment" value={metadata?.environment ?? 'Production'} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function CapabilityCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border bg-muted/20 p-3.5">
      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-muted/30 px-4 py-2.5">
      <span className="flex items-center gap-2 text-sm text-muted-foreground">
        {icon}
        {label}
      </span>
      <span className="text-sm font-medium">{value}</span>
    </div>
  );
}

function VersionStatus({ data }: { data?: GetVersionDto }) {
  const t = useT();
  const released = formatDate(data?.releaseDate ?? null);
  const status = !data
    ? {
        icon: CircleAlert,
        tone: 'text-muted-foreground',
        badge: <Badge variant="soft">{t('admin.about.unknown')}</Badge>,
        message: t('admin.about.checkFailed'),
      }
    : data.isLatest
      ? {
          icon: CircleCheck,
          tone: 'text-success',
          badge: <Badge variant="success">{t('admin.about.upToDate')}</Badge>,
          message: t('admin.about.latest'),
        }
      : {
          icon: CircleArrowUp,
          tone: 'text-[color:var(--warning)]',
          badge: <Badge variant="warning">{t('admin.about.updateAvailable')}</Badge>,
          message: released
            ? t('admin.about.newVersionReleased', {
                version: data.latestVersion ?? 'N/A',
                date: released,
              })
            : t('admin.about.newVersion', {
                version: data.latestVersion ?? 'N/A',
              }),
        };
  const Icon = status.icon;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/30 p-4">
      <Icon className={cn('size-5 shrink-0', status.tone)} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">
            {t('admin.about.currentVersion', {
              version: data?.currentVersion ?? 'N/A',
            })}
          </span>
          {status.badge}
        </div>
        <p className="text-xs text-muted-foreground">{status.message}</p>
      </div>
    </div>
  );
}
