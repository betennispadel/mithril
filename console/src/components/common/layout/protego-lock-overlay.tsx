import { useProtegoContext } from '@/contexts/protego-context';
import { LockScreen } from '@/components/common/lock-screen';
import { authClient } from '@/utils/authClient';

/** Renders the Protego lock screen when the session is idle-locked. */
export function ProtegoLockOverlay() {
  const { isLocked, unlock, settings } = useProtegoContext();
  const { data: session } = authClient.useSession();
  const user = session?.user;

  if (!isLocked) return null;

  return (
    <LockScreen
      onUnlock={unlock}
      blur={settings.blurContent}
      userName={user?.name ?? undefined}
      userAvatar={user?.image ?? undefined}
    />
  );
}
