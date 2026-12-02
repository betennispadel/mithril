import { createContext, useContext, type ReactNode } from 'react';
import { useProtego, type ProtegoState } from '@/hooks/use-protego';

const ProtegoContext = createContext<ProtegoState | null>(null);

export function ProtegoProvider({ children }: { children: ReactNode }) {
  const protego = useProtego();
  return (
    <ProtegoContext.Provider value={protego}>{children}</ProtegoContext.Provider>
  );
}

export function useProtegoContext(): ProtegoState {
  const ctx = useContext(ProtegoContext);
  if (!ctx) throw new Error('useProtegoContext must be inside <ProtegoProvider>');
  return ctx;
}
