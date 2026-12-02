import { useCallback, useEffect, useRef } from 'react';

const ACTIVITY_EVENTS: (keyof DocumentEventMap)[] = [
  'mousemove',
  'keydown',
  'mousedown',
  'touchstart',
  'scroll',
  'click',
];

/**
 * Fires `onIdle` after `timeoutMs` of inactivity.
 * Also supports a faster `hiddenTimeoutMs` when the tab is hidden.
 */
export function useIdleTimer(
  timeoutMs: number,
  hiddenTimeoutMs: number,
  onIdle: () => void,
  enabled = true,
) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onIdleRef = useRef(onIdle);
  onIdleRef.current = onIdle;

  const clear = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const start = useCallback(
    (ms: number) => {
      clear();
      timerRef.current = setTimeout(() => onIdleRef.current(), ms);
    },
    [clear],
  );

  const reset = useCallback(() => {
    if (!enabled) return;
    const isHidden = document.visibilityState === 'hidden';
    start(isHidden ? hiddenTimeoutMs : timeoutMs);
  }, [enabled, timeoutMs, hiddenTimeoutMs, start]);

  useEffect(() => {
    if (!enabled) {
      clear();
      return;
    }

    // Start initial timer
    start(timeoutMs);

    // Activity resets the timer
    const handleActivity = () => {
      if (document.visibilityState !== 'hidden') {
        start(timeoutMs);
      }
    };

    // Tab visibility changes the timeout duration
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        start(hiddenTimeoutMs);
      } else {
        start(timeoutMs);
      }
    };

    for (const event of ACTIVITY_EVENTS) {
      document.addEventListener(event, handleActivity, { passive: true });
    }
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clear();
      for (const event of ACTIVITY_EVENTS) {
        document.removeEventListener(event, handleActivity);
      }
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [enabled, timeoutMs, hiddenTimeoutMs, start, clear]);

  return { reset };
}
