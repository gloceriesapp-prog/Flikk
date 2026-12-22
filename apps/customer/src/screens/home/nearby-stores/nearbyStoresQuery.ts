import { queryOptions } from '@tanstack/react-query';
import { apiRequest } from '../../../api/client';
import type { DeliveryLocation } from '../../../store/useLocationStore';

export interface ApiNearestStore {
  id: string;
  name: string;
  photo_url: string | null;
  distance_km: number;
  is_active: boolean;
  open_time: string | null;
  close_time?: string | null;
  availability_override?: boolean | null;
  availability_override_until?: string | null;
  address_line?: string | null;
  city?: string | null;
}


// Coverage and the nearby-store shelf share one network request/cache entry.
// Keep coverage's existing one-minute freshness and explicit retry behaviour.
export function nearbyStoresQuery(location: DeliveryLocation | null) {
  return queryOptions({
    queryKey: ['home', 'nearby-stores', location?.latitude, location?.longitude],
    queryFn: ({ signal }) => apiRequest<ApiNearestStore[]>(
      `/stores/nearest?lat=${location!.latitude}&lng=${location!.longitude}`, { auth: false, signal }),
    enabled: location !== null, staleTime: 60_000, gcTime: 30 * 60_000,
  });
}
