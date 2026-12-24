// Kill switches from GET /app-config (admin "Feature flags" page). They only
// decide what the app shows; the server refuses a switched-off feature itself.
// So when the request fails or an old cached answer has no flags, everything
// stays on and the server has the last word.
import { useQuery } from '@tanstack/react-query';
import type { FeatureFlags } from '../../../../packages/shared/schemas/types';
import { fetchAppConfig, mapFlags } from './appConfig';

/** Same cached answer as useAppConfig, checked every minute while a screen uses it. */
export function useFeatureFlags(): FeatureFlags {
  const { data } = useQuery({ queryKey: ['app-config'], queryFn: fetchAppConfig, staleTime: 60_000, refetchInterval: 60_000 });
  return mapFlags(data?.flags);
}
