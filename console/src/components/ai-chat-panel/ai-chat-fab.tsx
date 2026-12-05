import { MithrandirIcon } from '@/components/icons/mithrandir-icon';
import { useAiChatPanelOpen } from '@/hooks/useAiChatPanel';
import { usePermission } from '@/hooks/usePermission';
import { useT } from '@/lib/i18n-dictionary';
import { cn } from '@/lib/utils';

/** Floating action button pinned to the bottom-right that opens the AI chat panel. */
export function AiChatFab() {
  const t = useT();
  const { state: isOpen, toggle } = useAiChatPanelOpen();
  const { hasPermission } = usePermission();

  if (!hasPermission('agent.read') || isOpen) return null;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={t('components.askAi.label')}
      title={t('components.askAi.label')}
      className={cn(
        'fixed bottom-6 right-6 z-50',
        'flex items-center justify-center',
        'size-14 md:size-16 rounded-full shadow-lg',
        'bg-primary text-primary-foreground',
        'hover:bg-primary/90 hover:scale-105',
        'active:scale-95',
        'transition-all duration-200',
        'cursor-pointer',
      )}
    >
      <MithrandirIcon className="size-7 md:size-9" />
    </button>
  );
}
