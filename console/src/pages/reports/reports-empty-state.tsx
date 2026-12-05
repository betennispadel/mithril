import { useT } from '@/lib/i18n-dictionary';
import { cn } from '@/lib/utils';
import { FileBarChart, Shield, Check } from 'lucide-react';
import { TEMPLATE_META, type ReportDraft, type ReportTemplate } from './report-meta';

const STARTERS: { template: ReportTemplate; icon: React.ReactNode }[] = [
  { template: 'SUMMARY', icon: <FileBarChart className="size-5" /> },
  { template: 'VULNERABILITY', icon: <Shield className="size-5" /> },
];

/** First visit: no report yet, so offer the two builtin templates instead of an empty table. */
export function ReportsEmptyState({ onStart }: { onStart: (draft: Partial<ReportDraft>) => void }) {
  const t = useT();
  return (
    <div className="flex flex-col items-center gap-8 rounded-2xl border border-dashed border-border/60 bg-gradient-to-b from-muted/40 to-transparent px-6 py-16 text-center">
      <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10">
        <FileBarChart className="size-8 text-primary" />
      </div>
      <div className="space-y-2">
        <h2 className="text-xl font-semibold tracking-tight">{t('reports.emptyState.title')}</h2>
        <p className="mx-auto max-w-lg text-sm leading-relaxed text-muted-foreground">
          {t('reports.emptyState.description')}
        </p>
      </div>
      <div className="grid w-full max-w-xl gap-4 sm:grid-cols-2">
        {STARTERS.map(({ template, icon }) => {
          const meta = TEMPLATE_META[template];
          return (
            <button
              key={template}
              type="button"
              onClick={() => onStart({ template })}
              className="group flex items-start gap-4 rounded-xl border-2 border-transparent bg-card p-5 text-left shadow-sm transition-all hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className={cn(
                'flex size-10 shrink-0 items-center justify-center rounded-lg transition-colors',
                'bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground',
              )}>
                {icon}
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-sm font-semibold">{t(meta.labelKey)}</span>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {t(meta.descriptionKey)}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
