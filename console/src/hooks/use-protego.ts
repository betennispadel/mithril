import { useCallback, useState } from 'react';
import { axiosInstance } from '@/services/apis/axios-client';
import { useIdleTimer } from './use-idle-timer';
import { useProtegoSettings, type ProtegoSettings } from './use-protego-settings';

export interface ProtegoState {
  isLocked: boolean;
  settings: ProtegoSettings;
  lockNow: () => void;
  unlock: (password: string) => Promise<boolean>;
}

const FALLBACK: ProtegoSettings = {
  enabled: true,
  timeoutMinutes: 5,
  hiddenTabTimeoutSeconds: 30,
  allowManualLock: true,
  blurContent: true,
};

export function useProtego(): ProtegoState {
  const { data: settings } = useProtegoSettings();
  const s = settings ?? FALLBACK;
  const [isLocked, setIsLocked] = useState(false);

  const handleIdle = useCallback(() => {
    setIsLocked(true);
  }, []);

  useIdleTimer(
    s.timeoutMinutes * 60_000,
    s.hiddenTabTimeoutSeconds * 1000,
    handleIdle,
    s.enabled && !isLocked,
  );

  const lockNow = useCallback(() => setIsLocked(true), []);

  const unlock = useCallback(async (password: string): Promise<boolean> => {
    try {
      await axiosInstance.post('/api/protego/verify', { password });
      setIsLocked(false);
      return true;
    } catch {
      return false;
    }
  }, []);

  return { isLocked, settings: s, lockNow, unlock };
}
