import Page from '@/components/common/page';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useQuery } from '@tanstack/react-query';
import {
  FileJson,
  Shield,
  Bug,
  FileCode,
  Network,
  FileSpreadsheet,
  Download,
  Info,
  Database,
  AlertTriangle,
} from 'lucide-react';
import { axiosInstance } from '@/services/apis/axios-client';

interface ExportFormat {
  key: string;
  label: string;
  description: string;
  extension: string;
  icon: React.ElementType;
  iconColor: string;
  iconBg: string;
  usedBy: string;
}

const EXPORT_FORMATS: ExportFormat[] = [
  {
    key: 'stix',
    label: 'STIX 2.1',
    description:
      'Structured Threat Information Expression — standardized language for sharing cyber threat intelligence across platforms and organizations.',
    extension: '.json',
    icon: FileJson,
    iconColor: 'text-blue-600 dark:text-blue-400',
    iconBg: 'bg-blue-100 dark:bg-blue-900/40',
    usedBy: 'SIEM, TIP platforms',
  },
  {
    key: 'misp',
    label: 'MISP',
    description:
      'Malware Information Sharing Platform event format — widely used for sharing IoCs and threat data across security communities.',
    extension: '.json',
    icon: Shield,
    iconColor: 'text-purple-600 dark:text-purple-400',
    iconBg: 'bg-purple-100 dark:bg-purple-900/40',
    usedBy: 'MISP instances, threat sharing',
  },
  {
    key: 'yara',
    label: 'YARA',
    description:
      'Pattern-matching rules for malware identification — detects malicious files and processes based on IoC patterns from discovered assets.',
    extension: '.yar',
    icon: Bug,
    iconColor: 'text-orange-600 dark:text-orange-400',
    iconBg: 'bg-orange-100 dark:bg-orange-900/40',
    usedBy: 'AV engines, EDR, sandboxes',
  },
  {
    key: 'sigma',
    label: 'Sigma',
    description:
      'Generic SIEM rule format — converts discovered threats into log detection rules compatible with Splunk, Elastic, QRadar, and more.',
    extension: '.yml',
    icon: FileCode,
    iconColor: 'text-green-600 dark:text-green-400',
    iconBg: 'bg-green-100 dark:bg-green-900/40',
    usedBy: 'Splunk, Elastic, QRadar, SIEM',
  },
  {
    key: 'snort',
    label: 'Snort / Suricata',
    description:
      'Network intrusion detection rules — block or alert on network traffic matching discovered malicious IPs, domains, and URLs.',
    extension: '.rules',
    icon: Network,
    iconColor: 'text-red-600 dark:text-red-400',
    iconBg: 'bg-red-100 dark:bg-red-900/40',
    usedBy: 'Snort, Suricata, pfSense',
  },
  {
    key: 'csv',
    label: 'CSV',
    description:
      'Comma-separated asset export — all CTI assets with threat scores, types, sources, and metadata in a universal spreadsheet format.',
    extension: '.csv',
    icon: FileSpreadsheet,
    iconColor: 'text-teal-600 dark:text-teal-400',
    iconBg: 'bg-teal-100 dark:bg-teal-900/40',
    usedBy: 'Excel, Google Sheets, analytics',
  },
];

function downloadExport(format: string) {
  window.open(`/api/cti-assets/export/${format}`, '_blank');
}

export default function CtiReportsPage() {
  const { data: stats } = useQuery({
    queryKey: ['cti-assets-stats'],
    queryFn: async () => {
      const res: any = await axiosInstance.get('/api/cti-assets/stats');
      return res;
    },
  });

  return (
    <Page
      title="Reports & Export"
      subtitle="Export threat intelligence data in industry-standard formats for integration with your security stack."
    >
      <div className="space-y-8">
        {/* Stats bar */}
        <div className="grid gap-4 sm:grid-cols-4">
          <Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="rounded-lg bg-primary/10 p-2">
                <Database className="size-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats?.totalAssets ?? '\u2014'}</p>
                <p className="text-xs text-muted-foreground">Total Assets</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="rounded-lg bg-destructive/10 p-2">
                <AlertTriangle className="size-5 text-destructive" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats?.totalFindings ?? '\u2014'}</p>
                <p className="text-xs text-muted-foreground">Total Findings</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="rounded-lg bg-orange-500/10 p-2">
                <Shield className="size-5 text-orange-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats?.highThreatCount ?? '\u2014'}</p>
                <p className="text-xs text-muted-foreground">High Threat</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="rounded-lg bg-green-500/10 p-2">
                <Network className="size-5 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats?.totalRelations ?? '\u2014'}</p>
                <p className="text-xs text-muted-foreground">Relations</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Export format cards */}
        <div>
          <h2 className="mb-1 text-lg font-semibold">Export Formats</h2>
          <p className="mb-5 text-sm text-muted-foreground">
            Download your CTI assets and indicators in the format that fits your tooling.
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {EXPORT_FORMATS.map((fmt) => {
              const Icon = fmt.icon;
              return (
                <Card
                  key={fmt.key}
                  className="group transition-shadow hover:shadow-md"
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`rounded-lg p-2.5 ${fmt.iconBg}`}>
                          <Icon className={`size-5 ${fmt.iconColor}`} />
                        </div>
                        <div>
                          <CardTitle className="text-base">{fmt.label}</CardTitle>
                          <div className="mt-1 flex items-center gap-2">
                            <Badge variant="secondary" className="font-mono text-[10px]">
                              {fmt.extension}
                            </Badge>
                            <span className="text-[11px] text-muted-foreground">
                              {fmt.usedBy}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {fmt.description}
                    </p>
                    <Button
                      className="w-full gap-2"
                      variant="outline"
                      onClick={() => downloadExport(fmt.key)}
                    >
                      <Download className="size-4" />
                      Download {fmt.label}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>

        {/* Info note */}
        <Card className="border-blue-200 bg-blue-50/50 dark:border-blue-900 dark:bg-blue-950/20">
          <CardContent className="flex gap-3 p-4">
            <Info className="mt-0.5 size-5 shrink-0 text-blue-500" />
            <div className="space-y-1 text-sm">
              <p className="font-medium text-blue-900 dark:text-blue-300">
                About rule-based exports
              </p>
              <p className="text-blue-800/80 dark:text-blue-400/80">
                YARA, Sigma, and Snort exports only include assets with a threat score of 40
                or higher to reduce false positives. STIX and MISP exports include all assets
                with full metadata. CSV exports contain every asset regardless of score.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </Page>
  );
}
