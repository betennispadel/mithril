import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import {
  getSystemConfigsControllerGetSettingsQueryKey,
  useSystemConfigsControllerGetSettings,
  useSystemConfigsControllerUpdateSettings,
} from '@/services/apis/gen/queries';
import { useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { toast } from 'sonner';

const TIMEOUT_OPTIONS = [
  { value: '1', label: '1 minute' },
  { value: '2', label: '2 minutes' },
  { value: '5', label: '5 minutes' },
  { value: '10', label: '10 minutes' },
  { value: '15', label: '15 minutes' },
  { value: '30', label: '30 minutes' },
];

const HIDDEN_TAB_OPTIONS = [
  { value: '10', label: '10 seconds' },
  { value: '30', label: '30 seconds' },
  { value: '60', label: '60 seconds' },
  { value: '120', label: '120 seconds' },
];

/**
 * Protego screen-lock settings panel for the admin console.
 * Each change is saved immediately, matching the auth settings pattern.
 */
export default function ProtegoSettings() {
  const queryClient = useQueryClient();
  const { data: settings, isLoading } = useSystemConfigsControllerGetSettings();
  const { mutate, isPending } = useSystemConfigsControllerUpdateSettings();

  const protego = (settings as any)?.protego ?? {
    enabled: true,
    timeoutMinutes: 5,
    hiddenTabTimeoutSeconds: 30,
    allowManualLock: true,
    blurContent: true,
  };

  const update = (patch: Record<string, unknown>) =>
    mutate(
      { data: { protego: { ...protego, ...patch } } as any },
      {
        onSuccess: () => {
          toast.success('Protego settings updated.');
          return queryClient.invalidateQueries({
            queryKey: getSystemConfigsControllerGetSettingsQueryKey(),
          });
        },
        onError: (error) => {
          toast.error(
            (error as AxiosError<{ message?: string }>).response?.data
              ?.message ?? 'Failed to update Protego settings.',
          );
        },
      },
    );

  if (isLoading) {
    return (
      <Card className="gap-4">
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="mt-1 h-4 w-72" />
        </CardHeader>
        <CardContent className="space-y-6">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="gap-4">
      <CardHeader>
        <CardTitle>Protego — Screen Lock</CardTitle>
        <CardDescription>
          Automatically lock the screen after inactivity to protect sensitive
          data when operators step away.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Enable toggle */}
        <div className="flex items-center justify-between gap-4">
          <Label
            htmlFor="protego-enabled"
            className="flex flex-col items-start gap-1 cursor-pointer"
          >
            <span className="font-medium">Enable screen lock</span>
            <span className="text-sm font-normal text-muted-foreground">
              Lock the screen after a period of inactivity. Users unlock with
              their password.
            </span>
          </Label>
          <Switch
            id="protego-enabled"
            checked={protego.enabled}
            disabled={isPending}
            onCheckedChange={(enabled) => update({ enabled })}
          />
        </div>

        {protego.enabled && (
          <>
            {/* Idle timeout */}
            <div className="flex items-center justify-between gap-4">
              <Label className="flex flex-col items-start gap-1">
                <span className="font-medium">Idle timeout</span>
                <span className="text-sm font-normal text-muted-foreground">
                  Time before the screen locks due to inactivity.
                </span>
              </Label>
              <Select
                value={String(protego.timeoutMinutes)}
                disabled={isPending}
                onValueChange={(v) =>
                  update({ timeoutMinutes: Number(v) })
                }
              >
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIMEOUT_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Hidden tab timeout */}
            <div className="flex items-center justify-between gap-4">
              <Label className="flex flex-col items-start gap-1">
                <span className="font-medium">Hidden tab lock</span>
                <span className="text-sm font-normal text-muted-foreground">
                  How quickly to lock when the browser tab is hidden or
                  minimized.
                </span>
              </Label>
              <Select
                value={String(protego.hiddenTabTimeoutSeconds)}
                disabled={isPending}
                onValueChange={(v) =>
                  update({ hiddenTabTimeoutSeconds: Number(v) })
                }
              >
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HIDDEN_TAB_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Manual lock toggle */}
            <div className="flex items-center justify-between gap-4">
              <Label
                htmlFor="protego-manual"
                className="flex flex-col items-start gap-1 cursor-pointer"
              >
                <span className="font-medium">Allow manual lock</span>
                <span className="text-sm font-normal text-muted-foreground">
                  Show a "Lock screen" button in the user menu.
                </span>
              </Label>
              <Switch
                id="protego-manual"
                checked={protego.allowManualLock}
                disabled={isPending}
                onCheckedChange={(allowManualLock) =>
                  update({ allowManualLock })
                }
              />
            </div>

            {/* Blur toggle */}
            <div className="flex items-center justify-between gap-4">
              <Label
                htmlFor="protego-blur"
                className="flex flex-col items-start gap-1 cursor-pointer"
              >
                <span className="font-medium">Blur content</span>
                <span className="text-sm font-normal text-muted-foreground">
                  Apply a blur effect to the page behind the lock screen to
                  hide sensitive information.
                </span>
              </Label>
              <Switch
                id="protego-blur"
                checked={protego.blurContent}
                disabled={isPending}
                onCheckedChange={(blurContent) => update({ blurContent })}
              />
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
