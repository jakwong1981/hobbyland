// frontend/src/hooks/useGunplaAlert.ts
import { useQuery } from '@tanstack/react-query';
import { fetchLatestAlert } from '../api/alert.api';

export const LATEST_ALERT_KEY = ['alerts', 'latest'] as const;
export const ALERT_LIST_KEY = ['alerts', 'list'] as const;

export function useLatestGunplaAlert() {
  return useQuery({
    queryKey: LATEST_ALERT_KEY,
    queryFn: fetchLatestAlert,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });
}
