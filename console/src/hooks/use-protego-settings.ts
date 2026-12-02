import { axiosInstance } from '@/services/apis/axios-client';
import { useQuery } from '@tanstack/react-query';

export interface ProtegoSettings {
  enabled: boolean;
  timeoutMinutes: number;
  hiddenTabTimeoutSeconds: number;
  allowManualLock: boolean;
  blurContent: boolean;
}

const DEFAULTS: ProtegoSettings = {
  enabled: true,
  timeoutMinutes: 5,
  hiddenTabTimeoutSeconds: 30,
  allowManualLock: true,
  blurContent: true,
};

async function fetchProtegoSettings(): Promise<ProtegoSettings> {
  const { data } = await axiosInstance.get<ProtegoSettings>(
    '/api/protego/settings',
  );
  return { ...DEFAULTS, ...data };
}

export function useProtegoSettings() {
  return useQuery({
    queryKey: ['protego', 'settings'],
    queryFn: fetchProtegoSettings,
    staleTime: 5 * 60 * 1000, // 5 minutes
    placeholderData: DEFAULTS,
  });
}
