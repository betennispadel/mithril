import Page from '@/components/common/page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useMutation } from '@tanstack/react-query';
import {
  ArrowLeft,
  Globe,
  Mail,
  Key,
  Wallet,
  Monitor,
  MessageCircle,
  Building2,
  User,
  Hash,
  Network,
  Eye,
  Bug,
  Phone,
  Package,
  Loader2,
  Sparkles,
  AlertTriangle,
  Clock,
  Gauge,
  X,
  Plus,
  Zap,
  Upload,
  FileJson,
  FileSpreadsheet,
} from 'lucide-react';
import { useState, useMemo, useCallback, useRef } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { axiosInstance } from '@/services/apis/axios-client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

// ── Types & Constants ───────────────────────────────────────────────────────

const CTI_TARGET_TYPES = [
  { value: 'DOMAIN', label: 'Domain', icon: Globe, color: 'border-blue-500 text-blue-600', placeholder: 'example.com', hint: 'Root domains or subdomains' },
  { value: 'EMAIL', label: 'Email', icon: Mail, color: 'border-purple-500 text-purple-600', placeholder: 'user@example.com', hint: 'Email addresses to monitor for leaks' },
  { value: 'KEYWORD', label: 'Keyword', icon: Key, color: 'border-yellow-500 text-yellow-600', placeholder: 'ransomware-group-name', hint: 'Terms to search across dark web and threat feeds' },
  { value: 'CRYPTO_WALLET', label: 'Wallet', icon: Wallet, color: 'border-emerald-500 text-emerald-600', placeholder: 'bc1q...', hint: 'BTC, ETH, or Monero wallet addresses' },
  { value: 'IP', label: 'IP Address', icon: Monitor, color: 'border-orange-500 text-orange-600', placeholder: '192.168.1.1', hint: 'IPv4 or IPv6 addresses' },
  { value: 'TELEGRAM_CHANNEL', label: 'Telegram', icon: MessageCircle, color: 'border-cyan-500 text-cyan-600', placeholder: '@channelname', hint: 'Telegram channels or usernames to monitor' },
  { value: 'ORGANIZATION', label: 'Organization', icon: Building2, color: 'border-indigo-500 text-indigo-600', placeholder: 'Acme Corp', hint: 'Company or org names' },
  { value: 'THREAT_ACTOR', label: 'Threat Actor', icon: User, color: 'border-red-500 text-red-600', placeholder: 'LockBit', hint: 'Known threat actor or group names' },
  { value: 'FILE_HASH', label: 'File Hash', icon: Hash, color: 'border-gray-500 text-gray-600', placeholder: 'sha256:a1b2c3...', hint: 'MD5, SHA1, or SHA256 hashes' },
  { value: 'ASN', label: 'ASN', icon: Network, color: 'border-lime-500 text-lime-600', placeholder: 'AS13335', hint: 'Autonomous System Numbers' },
  { value: 'ONION', label: 'Onion', icon: Eye, color: 'border-violet-500 text-violet-600', placeholder: 'example.onion', hint: 'Tor hidden service addresses' },
  { value: 'CVE', label: 'CVE', icon: Bug, color: 'border-amber-500 text-amber-600', placeholder: 'CVE-2024-1234', hint: 'CVE identifiers to track' },
  { value: 'URL', label: 'URL', icon: Globe, color: 'border-teal-500 text-teal-600', placeholder: 'https://example.com/path', hint: 'Full URLs to monitor' },
  { value: 'USERNAME', label: 'Username', icon: User, color: 'border-pink-500 text-pink-600', placeholder: 'username123', hint: 'Usernames across platforms' },
  { value: 'PHONE', label: 'Phone', icon: Phone, color: 'border-rose-500 text-rose-600', placeholder: '+1234567890', hint: 'Phone numbers in E.164 format' },
  { value: 'APP_PACKAGE', label: 'App Package', icon: Package, color: 'border-sky-500 text-sky-600', placeholder: 'com.example.app', hint: 'Android/iOS package identifiers' },
] as const;

const VALID_TYPES = new Set(CTI_TARGET_TYPES.map((t) => t.value));

const SCHEDULE_OPTIONS = [
  { value: 'disabled', label: 'Manual Only', desc: 'Scan on demand' },
  { value: 'every_30m', label: 'Every 30 min', desc: 'Real-time monitoring' },
  { value: 'every_1h', label: 'Hourly', desc: 'Near real-time' },
  { value: 'every_3h', label: 'Every 3 hours', desc: 'Frequent checks' },
  { value: 'every_6h', label: 'Every 6 hours', desc: '4x daily' },
  { value: 'every_12h', label: 'Every 12 hours', desc: '2x daily' },
  { value: 'daily', label: 'Daily', desc: 'Once per day' },
  { value: 'every_3d', label: 'Every 3 days', desc: 'Low frequency' },
  { value: 'weekly', label: 'Weekly', desc: 'Once per week' },
  { value: 'biweekly', label: 'Biweekly', desc: 'Every 2 weeks' },
  { value: 'monthly', label: 'Monthly', desc: 'Once per month' },
];

const PRIORITY_LEVELS = [
  { value: 1, label: 'Lowest', color: 'text-gray-400' },
  { value: 3, label: 'Low', color: 'text-blue-400' },
  { value: 5, label: 'Normal', color: 'text-green-500' },
  { value: 7, label: 'High', color: 'text-orange-500' },
  { value: 10, label: 'Critical', color: 'text-red-500' },
];

// ── Auto-detect target type ─────────────────────────────────────────────────

function detectType(value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  if (/^CVE-\d{4}-\d{4,}$/i.test(v)) return 'CVE';
  if (/^AS\d+$/i.test(v)) return 'ASN';
  if (/^[a-f0-9]{32}$/i.test(v) || /^[a-f0-9]{40}$/i.test(v) || /^[a-f0-9]{64}$/i.test(v)) return 'FILE_HASH';
  if (/^(bc1|[13])[a-zA-HJ-NP-Z0-9]{25,62}$/.test(v) || /^0x[a-fA-F0-9]{40}$/.test(v) || /^4[0-9AB][1-9A-HJ-NP-Za-km-z]{93}$/.test(v)) return 'CRYPTO_WALLET';
  if (/^https?:\/\/.+/.test(v)) return 'URL';
  if (/^@[\w]+$/.test(v)) return 'TELEGRAM_CHANNEL';
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return 'EMAIL';
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(v)) return 'IP';
  if (/^[a-fA-F0-9:]+:[a-fA-F0-9:]+$/.test(v)) return 'IP';
  if (/\.onion$/i.test(v)) return 'ONION';
  if (/^\+?\d{7,15}$/.test(v)) return 'PHONE';
  if (/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/i.test(v) && v.includes('.')) {
    if (/^com\.|^org\.|^net\./i.test(v)) return 'APP_PACKAGE';
    return 'DOMAIN';
  }
  return null;
}

interface ParsedTarget {
  value: string;
  type: string;
  autoDetected: boolean;
}

// ── File parsing helpers ────────────────────────────────────────────────────

function parseCSV(text: string): ParsedTarget[] {
  const lines = text.split(/\r?\n/).filter(Boolean);
  if (lines.length === 0) return [];

  // Detect header row
  const firstLine = lines[0].toLowerCase().trim();
  const hasHeader =
    firstLine.includes('value') ||
    firstLine.includes('target') ||
    firstLine.includes('type') ||
    firstLine.includes('indicator');
  const dataLines = hasHeader ? lines.slice(1) : lines;

  // Detect column indices from header
  let valueIdx = 0;
  let typeIdx = -1;
  if (hasHeader) {
    const cols = lines[0].split(/[,;\t]/).map((c) => c.trim().toLowerCase().replace(/"/g, ''));
    valueIdx = cols.findIndex((c) => c === 'value' || c === 'target' || c === 'indicator' || c === 'ioc');
    if (valueIdx === -1) valueIdx = 0;
    typeIdx = cols.findIndex((c) => c === 'type' || c === 'category' || c === 'ioc_type' || c === 'target_type');
  }

  const results: ParsedTarget[] = [];
  for (const line of dataLines) {
    const cols = line.split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, ''));
    const value = cols[valueIdx]?.trim();
    if (!value) continue;

    let type: string | null = null;
    if (typeIdx >= 0 && cols[typeIdx]) {
      const rawType = cols[typeIdx].trim().toUpperCase();
      if (VALID_TYPES.has(rawType)) {
        type = rawType;
      }
    }

    if (!type) {
      type = detectType(value);
    }

    results.push({
      value,
      type: type ?? 'KEYWORD',
      autoDetected: !type || typeIdx < 0,
    });
  }
  return results;
}

function parseJSON(text: string): ParsedTarget[] {
  const data = JSON.parse(text);
  const items: any[] = Array.isArray(data) ? data : data.targets ?? data.indicators ?? data.items ?? data.data ?? [];

  if (!Array.isArray(items)) return [];

  const results: ParsedTarget[] = [];
  for (const item of items) {
    if (typeof item === 'string') {
      const detected = detectType(item);
      results.push({ value: item, type: detected ?? 'KEYWORD', autoDetected: true });
      continue;
    }
    if (typeof item !== 'object' || !item) continue;

    const value = (item.value ?? item.target ?? item.indicator ?? item.ioc ?? '').toString().trim();
    if (!value) continue;

    let type: string | null = null;
    const rawType = (item.type ?? item.category ?? item.ioc_type ?? item.target_type ?? '').toString().trim().toUpperCase();
    if (rawType && VALID_TYPES.has(rawType)) {
      type = rawType;
    }

    if (!type) {
      type = detectType(value);
    }

    results.push({
      value,
      type: type ?? 'KEYWORD',
      autoDetected: !type,
    });
  }
  return results;
}

// ── Component ───────────────────────────────────────────────────────────────

export default function CtiStartDiscoveryPage() {
  const [selectedType, setSelectedType] = useState('DOMAIN');
  const [inputValue, setInputValue] = useState('');
  const [schedule, setSchedule] = useState('daily');
  const [priority, setPriority] = useState(5);
  const [maxRetries, setMaxRetries] = useState(3);
  const [autoDetect, setAutoDetect] = useState(true);
  const [label, setLabel] = useState('');
  const [importedTargets, setImportedTargets] = useState<ParsedTarget[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  // Parse text input targets
  const textTargets = useMemo((): ParsedTarget[] => {
    const values = inputValue
      .split(/[\n,]/)
      .map((v) => v.trim())
      .filter(Boolean);

    return values.map((v) => {
      if (autoDetect) {
        const detected = detectType(v);
        if (detected) {
          return { value: v, type: detected, autoDetected: true };
        }
      }
      return { value: v, type: selectedType, autoDetected: false };
    });
  }, [inputValue, selectedType, autoDetect]);

  // Merge text + imported targets
  const parsedTargets = useMemo(
    () => [...textTargets, ...importedTargets],
    [textTargets, importedTargets],
  );

  // Group by type for preview
  const typeGroups = useMemo(() => {
    const groups: Record<string, ParsedTarget[]> = {};
    for (const t of parsedTargets) {
      if (!groups[t.type]) groups[t.type] = [];
      groups[t.type].push(t);
    }
    return groups;
  }, [parsedTargets]);

  const duplicates = useMemo(() => {
    const seen = new Set<string>();
    const dupes: string[] = [];
    for (const t of parsedTargets) {
      const key = `${t.type}:${t.value}`;
      if (seen.has(key)) dupes.push(t.value);
      seen.add(key);
    }
    return dupes;
  }, [parsedTargets]);

  const uniqueTargets = useMemo(() => {
    const seen = new Set<string>();
    return parsedTargets.filter((t) => {
      const key = `${t.type}:${t.value}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [parsedTargets]);

  // ── File import logic ──

  const handleFileImport = useCallback((file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !['json', 'csv', 'tsv', 'txt'].includes(ext)) {
      toast.error('Unsupported file format. Use JSON, CSV, TSV, or TXT.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (!text?.trim()) {
        toast.error('File is empty');
        return;
      }

      try {
        let parsed: ParsedTarget[];
        if (ext === 'json') {
          parsed = parseJSON(text);
        } else {
          parsed = parseCSV(text);
        }

        if (parsed.length === 0) {
          toast.error('No valid targets found in file');
          return;
        }

        setImportedTargets((prev) => [...prev, ...parsed]);
        toast.success(`Imported ${parsed.length} targets from ${file.name}`);
      } catch (err) {
        toast.error(`Failed to parse ${file.name}: ${err instanceof Error ? err.message : 'Invalid format'}`);
      }
    };
    reader.readAsText(file);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFileImport(file);
    },
    [handleFileImport],
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFileImport(file);
      e.target.value = '';
    },
    [handleFileImport],
  );

  const clearImported = useCallback(() => {
    setImportedTargets([]);
    toast.info('Cleared imported targets');
  }, []);

  const discoverMutation = useMutation({
    mutationFn: (targets: { value: string; type: string; scanSchedule: string; scanPriority: number; maxRetries: number; label?: string }[]) =>
      axiosInstance.post('/api/cti-targets/discover', { targets }),
    onSuccess: (data) => {
      const count = Array.isArray(data) ? data.length : 0;
      toast.success(`Discovery started for ${count} targets`);
      navigate({ to: '/cti' });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Discovery failed');
    },
  });

  const handleSubmit = () => {
    if (uniqueTargets.length === 0) {
      toast.error('Enter at least one target value');
      return;
    }
    const targets = uniqueTargets.map((t) => ({
      value: t.value,
      type: t.type,
      scanSchedule: schedule,
      scanPriority: priority,
      maxRetries,
      ...(label ? { label } : {}),
    }));
    discoverMutation.mutate(targets);
  };

  const removeTarget = useCallback(
    (value: string, fromImported: boolean) => {
      if (fromImported) {
        setImportedTargets((prev) => {
          const idx = prev.findIndex((t) => t.value === value);
          if (idx < 0) return prev;
          const next = [...prev];
          next.splice(idx, 1);
          return next;
        });
      } else {
        const lines = inputValue.split('\n');
        const filtered = lines.filter((l) => l.trim() !== value);
        setInputValue(filtered.join('\n'));
      }
    },
    [inputValue],
  );

  const selectedConfig = CTI_TARGET_TYPES.find((t) => t.value === selectedType);
  const currentPriority = PRIORITY_LEVELS.find((p) => p.value === priority) ?? PRIORITY_LEVELS[2];

  return (
    <Page
      title={
        <div className="flex items-center gap-3">
          <Link to="/cti">
            <Button variant="ghost" size="icon" className="size-8">
              <ArrowLeft className="size-4" />
            </Button>
          </Link>
          <span>Start Discovery</span>
        </div>
      }
      subtitle="Add targets for automated threat intelligence scanning"
      permission="vulnerability.write"
    >
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        {/* ── Left: Input ── */}
        <div className="space-y-6">
          {/* Type selector */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Target Type</label>
              <div className="flex items-center gap-2">
                <Sparkles className="size-3.5 text-amber-500" />
                <span className="text-xs text-muted-foreground">Auto-detect</span>
                <Switch checked={autoDetect} onCheckedChange={setAutoDetect} />
              </div>
            </div>
            {autoDetect && (
              <p className="text-xs text-muted-foreground">
                Type is auto-detected from input. Fallback type below is used when detection fails.
              </p>
            )}
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
              {CTI_TARGET_TYPES.map((t) => {
                const Icon = t.icon;
                const isSelected = selectedType === t.value;
                return (
                  <button
                    key={t.value}
                    onClick={() => setSelectedType(t.value)}
                    className={cn(
                      'flex flex-col items-center gap-1 rounded-lg border-2 p-2.5 text-[11px] font-medium transition-all',
                      isSelected
                        ? `${t.color} border-current bg-current/5`
                        : 'border-transparent bg-muted/50 text-muted-foreground hover:bg-muted',
                    )}
                  >
                    <Icon className="size-4" />
                    {t.label}
                  </button>
                );
              })}
            </div>
            {selectedConfig && (
              <p className="text-xs text-muted-foreground">{selectedConfig.hint}</p>
            )}
          </div>

          {/* Value input */}
          <div className="space-y-2">
            <label className="text-sm font-medium">
              Target Values
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                (one per line or comma-separated)
              </span>
            </label>
            <Textarea
              placeholder={selectedConfig ? `${selectedConfig.placeholder}\n${selectedConfig.placeholder.replace(/example|user|192\.168\.1\.1|LockBit/, (m) => m + '2')}` : 'Enter values...'}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              rows={6}
              className="font-mono text-sm"
            />
          </div>

          {/* File import zone */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium">
              <Upload className="size-3.5" />
              Import from File
              <span className="text-xs font-normal text-muted-foreground">
                (JSON, CSV, TSV, TXT)
              </span>
            </label>
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                'flex cursor-pointer flex-col items-center gap-3 rounded-lg border-2 border-dashed p-6 transition-colors',
                isDragOver
                  ? 'border-primary bg-primary/5'
                  : 'border-muted-foreground/25 hover:border-muted-foreground/50 hover:bg-muted/30',
              )}
            >
              <div className="flex items-center gap-3">
                <FileJson className="size-8 text-blue-500/60" />
                <FileSpreadsheet className="size-8 text-green-500/60" />
              </div>
              <div className="text-center">
                <p className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">Click to upload</span> or drag & drop
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  CSV: columns <code className="rounded bg-muted px-1">value,type</code> &nbsp;|&nbsp;
                  JSON: array of <code className="rounded bg-muted px-1">{`{value, type}`}</code>
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.csv,.tsv,.txt"
                onChange={handleFileSelect}
                className="hidden"
              />
            </div>
            {importedTargets.length > 0 && (
              <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2">
                <span className="text-xs text-muted-foreground">
                  <Upload className="mr-1 inline size-3" />
                  {importedTargets.length} imported target{importedTargets.length !== 1 ? 's' : ''}
                </span>
                <Button variant="ghost" size="sm" onClick={clearImported} className="h-6 px-2 text-xs">
                  <X className="mr-1 size-3" />
                  Clear
                </Button>
              </div>
            )}
          </div>

          {/* Label (optional) */}
          <div className="space-y-2">
            <label className="text-sm font-medium">
              Label <span className="text-xs font-normal text-muted-foreground">(optional)</span>
            </label>
            <Input
              placeholder="e.g. Q4 2026 monitoring batch"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>

          {/* Schedule + Priority row */}
          <div className="grid gap-4 sm:grid-cols-3">
            {/* Schedule */}
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-sm font-medium">
                <Clock className="size-3.5" />
                Scan Schedule
              </label>
              <Select value={schedule} onValueChange={setSchedule}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SCHEDULE_OPTIONS.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      <div className="flex items-center gap-2">
                        <span>{s.label}</span>
                        <span className="text-xs text-muted-foreground">
                          {s.desc}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Priority */}
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-sm font-medium">
                <Gauge className="size-3.5" />
                Priority
              </label>
              <Select value={String(priority)} onValueChange={(v) => setPriority(Number(v))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITY_LEVELS.map((p) => (
                    <SelectItem key={p.value} value={String(p.value)}>
                      <span className={p.color}>{p.label} ({p.value})</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Max Retries */}
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-sm font-medium">
                <Zap className="size-3.5" />
                Max Retries
              </label>
              <Select value={String(maxRetries)} onValueChange={(v) => setMaxRetries(Number(v))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 5, 7, 10].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n} {n === 3 ? '(default)' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Submit */}
          <div className="flex items-center gap-4 pt-2">
            <Button
              size="lg"
              onClick={handleSubmit}
              disabled={discoverMutation.isPending || uniqueTargets.length === 0}
              className="min-w-[200px]"
            >
              {discoverMutation.isPending ? (
                <>
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                  Starting...
                </>
              ) : (
                <>
                  <Plus className="mr-1.5 size-4" />
                  Start Discovery ({uniqueTargets.length})
                </>
              )}
            </Button>
            {duplicates.length > 0 && (
              <span className="text-xs text-amber-600">
                <AlertTriangle className="mr-1 inline size-3" />
                {duplicates.length} duplicate(s) will be skipped
              </span>
            )}
          </div>
        </div>

        {/* ── Right: Preview Panel ── */}
        <div className="space-y-4">
          <Card>
            <CardContent className="p-4">
              <h3 className="mb-3 text-sm font-semibold">Preview</h3>
              {uniqueTargets.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  Enter values on the left or import a file to see parsed targets here
                </p>
              ) : (
                <div className="space-y-3">
                  {/* Summary */}
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(typeGroups).map(([type, items]) => {
                      const cfg = CTI_TARGET_TYPES.find((t) => t.value === type);
                      return (
                        <Badge
                          key={type}
                          variant="outline"
                          className={cfg?.color ?? ''}
                        >
                          {type}: {items.length}
                        </Badge>
                      );
                    })}
                  </div>

                  {/* Source indicators */}
                  {importedTargets.length > 0 && textTargets.length > 0 && (
                    <div className="flex gap-3 text-[10px] text-muted-foreground">
                      <span>Manual: {textTargets.length}</span>
                      <span>Imported: {importedTargets.length}</span>
                    </div>
                  )}

                  {/* Target list */}
                  <div className="max-h-[400px] space-y-1 overflow-y-auto">
                    {uniqueTargets.map((t, i) => {
                      const cfg = CTI_TARGET_TYPES.find((c) => c.value === t.type);
                      const Icon = cfg?.icon ?? Globe;
                      const isImported = i >= textTargets.length;
                      return (
                        <div
                          key={`${t.type}-${t.value}-${i}`}
                          className="group flex items-center gap-2 rounded px-2 py-1.5 hover:bg-muted/50"
                        >
                          <Icon className={cn('size-3.5 shrink-0', cfg?.color?.split(' ')[1])} />
                          <span className="min-w-0 flex-1 truncate font-mono text-xs">
                            {t.value}
                          </span>
                          {t.autoDetected && (
                            <Sparkles className="size-3 shrink-0 text-amber-500" />
                          )}
                          {isImported && (
                            <Upload className="size-3 shrink-0 text-blue-400" />
                          )}
                          <Badge variant="outline" className="shrink-0 text-[9px]">
                            {t.type}
                          </Badge>
                          <button
                            onClick={() => removeTarget(t.value, isImported)}
                            className="shrink-0 opacity-0 group-hover:opacity-100"
                          >
                            <X className="size-3 text-muted-foreground hover:text-destructive" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Config summary */}
          <Card>
            <CardContent className="space-y-2 p-4 text-xs">
              <h3 className="text-sm font-semibold">Configuration</h3>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Schedule</span>
                <span className="font-medium">
                  {SCHEDULE_OPTIONS.find((s) => s.value === schedule)?.label}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Priority</span>
                <span className={cn('font-medium', currentPriority.color)}>
                  {currentPriority.label} ({priority})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Max Retries</span>
                <span className="font-medium">{maxRetries}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Auto-detect</span>
                <span className="font-medium">{autoDetect ? 'On' : 'Off'}</span>
              </div>
              {label && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Label</span>
                  <span className="max-w-[180px] truncate font-medium">{label}</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* File format help */}
          <Card>
            <CardContent className="space-y-3 p-4 text-xs">
              <h3 className="text-sm font-semibold">File Import Formats</h3>
              <div className="space-y-2">
                <div>
                  <div className="flex items-center gap-1.5 font-medium">
                    <FileSpreadsheet className="size-3.5 text-green-500" />
                    CSV / TSV
                  </div>
                  <pre className="mt-1 rounded bg-muted p-2 text-[10px] leading-relaxed">
{`value,type
example.com,DOMAIN
1.2.3.4,IP
user@test.com,EMAIL`}
                  </pre>
                </div>
                <div>
                  <div className="flex items-center gap-1.5 font-medium">
                    <FileJson className="size-3.5 text-blue-500" />
                    JSON
                  </div>
                  <pre className="mt-1 rounded bg-muted p-2 text-[10px] leading-relaxed">
{`[
  {"value":"example.com","type":"DOMAIN"},
  {"value":"1.2.3.4","type":"IP"}
]`}
                  </pre>
                </div>
                <p className="text-muted-foreground">
                  Type column is optional — auto-detect works on imported values too.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </Page>
  );
}
