import { createContext, useContext, type ReactNode } from 'react';
import { useProtego, type ProtegoState } from '@/hooks/use-protego';

const NOOP_STATE: ProtegoState = {
  isLocked: false,
  settings: {
    enabled: false,
    timeoutMinutes: 5,
    hiddenTabTimeoutSeconds: 30,
    allowManualLock: false,
    blurContent: true,
  },
  lockNow: () => {},
  unlock: async () => false,
};

const ProtegoContext = createContext<ProtegoState>(NOOP_STATE);

export function ProtegoProvider({ children }: { children: ReactNode }) {
  const protego = useProtego();
  return (
    <ProtegoContext.Provider value={protego}>{children}</ProtegoContext.Provider>
  );
}

export function useProtegoContext(): ProtegoState {
  return useContext(ProtegoContext);
}
