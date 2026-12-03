import { useCallback, useEffect, useState } from 'react';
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

const LOCK_KEY = 'protego_locked';

export function useProtego(): ProtegoState {
  const { data: settings } = useProtegoSettings();
  const s = settings ?? FALLBACK;

  // Persist lock state in sessionStorage so page refresh keeps the lock
  const [isLocked, setIsLocked] = useState(() => {
    try {
      return sessionStorage.getItem(LOCK_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      if (isLocked) {
        sessionStorage.setItem(LOCK_KEY, '1');
      } else {
        sessionStorage.removeItem(LOCK_KEY);
      }
    } catch {
      // sessionStorage unavailable
    }
  }, [isLocked]);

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
