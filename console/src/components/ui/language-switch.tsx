import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { saveAccountLanguage } from '@/lib/account-language';
import {
  nativeName,
  prefetchLanguages,
  useSupportedLanguages,
  useT,
} from '@/lib/i18n-dictionary';
import { useLanguage } from '@/utils/languageState';
import { useQueryClient } from '@tanstack/react-query';
import { Languages } from 'lucide-react';

/** Compact language picker for the header bar (icon button + dropdown). */
export function LanguageSwitch() {
  const t = useT();
  const lang = useLanguage();
  const queryClient = useQueryClient();
  const { data: languages } = useSupportedLanguages();
  const options = languages?.length ? languages : [lang];

  const select = (code: string) => {
    requestAnimationFrame(() => {
      void saveAccountLanguage(code).then(() =>
        queryClient.invalidateQueries({
          predicate: (q) =>
            String(q.queryKey[0]).startsWith('/api/notifications'),
        }),
      );
    });
  };

  return (
    <DropdownMenu
      modal={false}
      onOpenChange={(open) => open && prefetchLanguages(options)}
    >
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="scale-95 rounded-full">
          <Languages className="size-[1.2rem]" />
          <span className="sr-only">{t('ui.userMenu.language')}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuRadioGroup value={lang} onValueChange={select}>
          {options.map((code) => (
            <DropdownMenuRadioItem key={code} value={code} lang={code}>
              {nativeName(code)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
