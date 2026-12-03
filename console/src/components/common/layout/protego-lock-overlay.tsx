import { useProtegoContext } from '@/contexts/protego-context';
import { LockScreen } from '@/components/common/lock-screen';

/** Renders the Protego lock screen when the session is idle-locked. */
export function ProtegoLockOverlay() {
  const { isLocked, unlock, settings } = useProtegoContext();

  if (!isLocked) return null;

  return <LockScreen onUnlock={unlock} blur={settings.blurContent} />;
}
