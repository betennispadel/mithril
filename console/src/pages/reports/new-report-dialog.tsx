import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { CronScheduleBuilder } from '@/components/ui/cron-schedule-builder';
import { DatePickerWithRange } from '@/components/ui/date-picker-range';
import {
  Dialog,
  DialogContent,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { getLocalTimezone, getNextRun } from '@/lib/cron-schedule';
import { formatDate } from '@/lib/date-locale';
import { useT } from '@/lib/i18n-dictionary';
import { cn } from '@/lib/utils';
import { useAttackSurfaceQueryControllerListSaved } from '@/services/apis/gen/queries';
import {
  EMPTY_DRAFT,
  PERIOD_PRESETS,
  SEVERITY_OPTIONS,
  TEMPLATE_META,
  type ReportDraft,
  type ReportTemplate,
} from './report-meta';
import { ReportTargetPicker } from './report-target-picker';
import { useGenerateReport } from './use-generate-report';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  ClipboardList,
  FileBarChart,
  FileText,
  Search,
  Shield,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';

interface NewReportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialDraft?: Partial<ReportDraft>;
}

const TEMPLATES: ReportTemplate[] = ['SUMMARY', 'VULNERABILITY', 'QUERY'];

const TEMPLATE_ICONS: Record<ReportTemplate, React.ReactNode> = {
  SUMMARY: <FileBarChart className="size-6" />,
  VULNERABILITY: <Shield className="size-6" />,
  QUERY: <Search className="size-6" />,
};

const TOTAL_STEPS = 3;

function StepIndicator({ current }: { current: number }) {
  const t = useT();
  const steps = [
    { key: 1, icon: <ClipboardList className="size-4" />, label: t('reports.wizard.step1.title') },
    { key: 2, icon: <Sparkles className="size-4" />, label: t('reports.wizard.step2.title') },
    { key: 3, icon: <Zap className="size-4" />, label: t('reports.wizard.step3.title') },
  ];

  return (
    <div className="flex items-center justify-center gap-1 px-6 pt-5 pb-2">
      {steps.map((step, i) => (
        <div key={step.key} className="flex items-center">
          <div
            className={cn(
              'flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium transition-all',
              current === step.key
                ? 'bg-primary text-primary-foreground shadow-sm'
                : current > step.key
                  ? 'bg-primary/10 text-primary'
                  : 'bg-muted text-muted-foreground',
            )}
          >
            {current > step.key ? <Check className="size-3.5" /> : step.icon}
            <span className="hidden sm:inline">{step.label}</span>
          </div>
          {i < steps.length - 1 && (
            <div
              className={cn(
                'mx-1 h-px w-6 sm:w-10',
                current > step.key ? 'bg-primary' : 'bg-border',
              )}
            />
          )}
        </div>
      ))}
    </div>
  );
}

function Section({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <Label className="text-sm font-medium">{label}</Label>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

export function NewReportDialog({ open, onOpenChange, initialDraft }: NewReportDialogProps) {
  const t = useT();
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<ReportDraft>({ ...EMPTY_DRAFT, ...initialDraft });
  const { generate, isPending } = useGenerateReport();
  const { data: savedQueries } = useAttackSurfaceQueryControllerListSaved({
    query: { enabled: open && draft.template === 'QUERY' },
  });

  const update = (patch: Partial<ReportDraft>) => setDraft((prev) => ({ ...prev, ...patch }));
  const isQuery = draft.template === 'QUERY';
  const scheduled = draft.repeat && !isQuery;

  const canProceed = () => {
    if (step === 1) return true;
    if (step === 2) {
      if (isQuery) return Boolean(draft.savedQueryId);
      if (!scheduled) return draft.period !== 'custom' || Boolean(draft.customRange?.from);
      return true;
    }
    if (step === 3) {
      if (scheduled) return Boolean(draft.cron);
      return true;
    }
    return true;
  };

  const submit = async () => {
    if (await generate(draft)) {
      onOpenChange(false);
      setStep(1);
    }
  };

  const handleClose = (v: boolean) => {
    onOpenChange(v);
    if (!v) setStep(1);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        {/* Step indicator */}
        <StepIndicator current={step} />

        {/* Step header */}
        <div className="px-6 pt-3 pb-1">
          <h2 className="text-lg font-semibold tracking-tight">
            {t(`reports.wizard.step${step}.title`)}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t(`reports.wizard.step${step}.subtitle`)}
          </p>
        </div>

        {/* Step content */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {step === 1 && (
            <div role="radiogroup" className="grid gap-3">
              {TEMPLATES.map((template) => {
                const meta = TEMPLATE_META[template];
                const selected = draft.template === template;
                return (
                  <button
                    key={template}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      update({
                        template,
                        minSeverity: undefined,
                        repeat: template === 'QUERY' ? false : draft.repeat,
                      });
                    }}
                    className={cn(
                      'group flex items-start gap-4 rounded-xl border-2 p-4 text-left transition-all hover:shadow-md',
                      selected
                        ? 'border-primary bg-primary/5 shadow-sm'
                        : 'border-transparent bg-muted/40 hover:bg-accent',
                    )}
                  >
                    <div
                      className={cn(
                        'flex size-12 shrink-0 items-center justify-center rounded-xl transition-colors',
                        selected
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-muted-foreground group-hover:bg-background',
                      )}
                    >
                      {TEMPLATE_ICONS[template]}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">{t(meta.labelKey)}</span>
                        {selected && (
                          <span className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                            <Check className="size-3" />
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        {t(meta.descriptionKey)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              {isQuery ? (
                <Section label={t('reports.generate.savedQuery')}>
                  <Select
                    value={draft.savedQueryId ?? ''}
                    onValueChange={(savedQueryId) => update({ savedQueryId })}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={t('reports.generate.savedQueryPlaceholder')} />
                    </SelectTrigger>
                    <SelectContent>
                      {(savedQueries ?? []).length === 0 ? (
                        <div className="px-2 py-1.5 text-sm text-muted-foreground">
                          {t('reports.generate.savedQueryEmpty')}
                        </div>
                      ) : (
                        savedQueries?.map((saved) => (
                          <SelectItem key={saved.id} value={saved.id}>
                            {saved.name}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </Section>
              ) : (
                <>
                  <Section label={t('reports.generate.period')}>
                    <div className="flex flex-wrap gap-1.5">
                      {PERIOD_PRESETS.map((preset) => (
                        <Button
                          key={preset.value}
                          type="button"
                          size="sm"
                          variant={draft.period === preset.value ? 'default' : 'outline'}
                          className="h-8 rounded-full"
                          aria-pressed={draft.period === preset.value}
                          onClick={() => update({ period: preset.value })}
                        >
                          {t(preset.labelKey)}
                        </Button>
                      ))}
                    </div>
                    {draft.period === 'custom' && (
                      <DatePickerWithRange
                        value={draft.customRange}
                        onChange={(customRange) => update({ customRange })}
                        label={t('reports.generate.pickDates')}
                      />
                    )}
                  </Section>

                  <Section label={t('reports.generate.targets')} hint={t('reports.generate.targetsHint')}>
                    <ReportTargetPicker
                      value={draft.targetIds}
                      onChange={(targetIds) => update({ targetIds })}
                    />
                  </Section>

                  {draft.template === 'VULNERABILITY' && (
                    <Section
                      label={t('reports.generate.minSeverity')}
                      hint={t('reports.generate.minSeverityHint')}
                    >
                      <SeverityThreshold
                        value={draft.minSeverity}
                        onChange={(minSeverity) => update({ minSeverity })}
                      />
                    </Section>
                  )}
                </>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              {/* Summary card */}
              <div className="rounded-xl border bg-muted/30 p-4">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                  <FileText className="size-4 text-primary" />
                  {t('reports.wizard.review.template')}
                </h3>
                <div className="grid gap-2 text-sm">
                  <SummaryRow
                    icon={<ClipboardList className="size-3.5" />}
                    label={t('reports.wizard.review.template')}
                    value={t(TEMPLATE_META[draft.template].labelKey)}
                  />
                  {!isQuery && (
                    <SummaryRow
                      icon={<Calendar className="size-3.5" />}
                      label={t('reports.wizard.review.period')}
                      value={t(PERIOD_PRESETS.find((p) => p.value === draft.period)?.labelKey ?? '')}
                    />
                  )}
                  {!isQuery && (
                    <SummaryRow
                      icon={<Target className="size-3.5" />}
                      label={t('reports.wizard.review.targets')}
                      value={
                        draft.targetIds.length === 0
                          ? t('reports.wizard.review.allTargets')
                          : t('reports.wizard.review.targetsSelected', { count: draft.targetIds.length })
                      }
                    />
                  )}
                  {draft.template === 'VULNERABILITY' && draft.minSeverity && (
                    <SummaryRow
                      icon={<Shield className="size-3.5" />}
                      label={t('reports.wizard.review.severity')}
                      value={draft.minSeverity}
                    />
                  )}
                </div>
              </div>

              {/* Delivery */}
              <Section label={t('reports.generate.delivery')}>
                <div role="radiogroup" className="overflow-hidden rounded-xl border">
                  <DeliveryOption
                    selected={!draft.repeat}
                    title={t('reports.generate.now')}
                    description={t('reports.generate.nowHint')}
                    onSelect={() => update({ repeat: false })}
                  />
                  <DeliveryOption
                    selected={scheduled}
                    disabled={isQuery}
                    title={t('reports.generate.schedule')}
                    description={
                      isQuery ? t('reports.generate.queryNoSchedule') : t('reports.generate.scheduleHint')
                    }
                    onSelect={() => update({ repeat: true })}
                  >
                    {scheduled && (
                      <div className="space-y-3 pt-3">
                        <CronScheduleBuilder onChange={(change) => update({ cron: change.cron })} />
                        <UpcomingRuns cron={draft.cron} />
                      </div>
                    )}
                  </DeliveryOption>
                </div>
              </Section>
            </div>
          )}
        </div>

        {/* Footer with navigation */}
        <div className="flex items-center justify-between border-t px-6 py-4">
          <div>
            {step > 1 ? (
              <Button variant="ghost" onClick={() => setStep((s) => s - 1)} className="gap-1.5">
                <ArrowLeft className="size-4" />
                {t('reports.wizard.back')}
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => handleClose(false)}>
                {t('common.cancel')}
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {t('reports.wizard.step.of', { current: step, total: TOTAL_STEPS })}
            </span>
            {step < TOTAL_STEPS ? (
              <Button onClick={() => setStep((s) => s + 1)} disabled={!canProceed()} className="gap-1.5">
                {t('reports.wizard.next')}
                <ArrowRight className="size-4" />
              </Button>
            ) : (
              <Button onClick={() => void submit()} disabled={!canProceed() || isPending} className="gap-1.5">
                {isPending
                  ? t('reports.generate.generating')
                  : scheduled
                    ? t('reports.generate.saveSchedule')
                    : t('reports.generate.generate')}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SummaryRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-background/60 px-3 py-2">
      <span className="flex items-center gap-2 text-muted-foreground">
        {icon}
        {label}
      </span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

const UPCOMING_RUNS = 3;

function UpcomingRuns({ cron }: { cron: string }) {
  const t = useT();
  const runs = useMemo(() => {
    const timezone = getLocalTimezone();
    const dates: Date[] = [];
    let from = new Date();
    for (let i = 0; i < UPCOMING_RUNS; i++) {
      const next = cron ? getNextRun(cron, timezone, from) : null;
      if (!next) break;
      dates.push(next);
      from = new Date(next.getTime() + 60_000);
    }
    return dates;
  }, [cron]);

  if (runs.length === 0) return null;
  return (
    <div className="space-y-1 text-xs">
      <div className="text-muted-foreground">{t('reports.generate.upcomingRuns')}</div>
      <ol className="space-y-0.5 tabular-nums">
        {runs.map((run) => (
          <li key={run.getTime()}>{formatDate(run, 'EEE, PP p')}</li>
        ))}
      </ol>
    </div>
  );
}

function SeverityThreshold({
  value,
  onChange,
}: {
  value?: ReportDraft['minSeverity'];
  onChange: (value: ReportDraft['minSeverity']) => void;
}) {
  const t = useT();
  const selectedIndex = SEVERITY_OPTIONS.findIndex((option) => option.value === value);
  return (
    <div role="radiogroup" className="grid grid-cols-5 overflow-hidden rounded-lg border">
      <button
        type="button"
        role="radio"
        aria-checked={!value}
        onClick={() => onChange(undefined)}
        className={cn(
          'h-9 border-r text-sm text-muted-foreground transition-colors hover:bg-accent',
          !value && 'bg-accent font-medium text-foreground',
        )}
      >
        {t('reports.generate.minSeverityAny')}
      </button>
      {SEVERITY_OPTIONS.map((option, index) => {
        const included = selectedIndex >= 0 && index <= selectedIndex;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            onClick={() => onChange(option.value)}
            className={cn(
              'flex h-9 items-center justify-center gap-1.5 border-r text-sm text-muted-foreground transition-colors last:border-r-0 hover:bg-accent',
              included && 'bg-accent text-foreground',
              option.value === value && 'font-medium',
            )}
          >
            <span className={cn('size-1.5 rounded-full', option.color)} />
            {t(option.labelKey)}
          </button>
        );
      })}
    </div>
  );
}

function DeliveryOption({
  selected,
  disabled,
  title,
  description,
  onSelect,
  children,
}: {
  selected: boolean;
  disabled?: boolean;
  title: string;
  description: string;
  onSelect: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div
      role="radio"
      aria-checked={selected}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      onClick={() => !disabled && onSelect()}
      onKeyDown={(e) => {
        if (!disabled && (e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) {
          e.preventDefault();
          onSelect();
        }
      }}
      className={cn(
        'flex gap-3 border-b p-3.5 last:border-b-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
        selected && 'bg-primary/5',
      )}
    >
      <span
        className={cn(
          'mt-0.5 size-4 shrink-0 rounded-full border-[1.5px] border-input',
          selected && 'border-[5px] border-primary',
        )}
      />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium">{title}</div>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        <div onClick={(e) => e.stopPropagation()}>{children}</div>
      </div>
    </div>
  );
}
