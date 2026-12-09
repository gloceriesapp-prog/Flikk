// Coverage and nearby shops use the same public discovery query. Query's
// select reads the nearest row without a second limit=1 backend request.
// Empty results, coverage errors and explicit retry retain their own states.

import { useQuery } from '@tanstack/react-query';
import { nearbyStoresQuery, type ApiNearestStore } from './nearby-stores/nearbyStoresQuery';
import { useLocationStore } from '../../store/useLocationStore';

const firstStore = (rows: ApiNearestStore[]) => rows[0] ?? null;

export function useNearestStore() {
  const deliveryLocation = useLocationStore((s) => s.location);

  const query = useQuery({ ...nearbyStoresQuery(deliveryLocation), select: firstStore });

  const hasResolved = query.isSuccess;

  return {
    storeId: query.data?.id,
    storeName: query.data?.name,
    isLoading: query.isLoading,
    isServiceable: !deliveryLocation || !hasResolved || query.data !== null,
    serviceability: !deliveryLocation ? 'needs-location' : query.isError ? 'error' : !hasResolved ? 'checking' : query.data ? 'available' : 'unavailable',
    isError: query.isError,
    refetch: query.refetch,
  };
}
