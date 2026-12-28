// Coverage and nearby shops use the same public discovery query. Query's
// select reads the nearest row without a second limit=1 backend request.
// Empty results, coverage errors and explicit retry retain their own states.

import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { nearbyStoresQuery, type ApiNearestStore } from './nearby-stores/nearbyStoresQuery';
import { useLocationStore } from '../../store/useLocationStore';

const firstStore = (rows: ApiNearestStore[]) => rows[0] ?? null;

// The last answer for any spot. While a new spot is being checked, someone who
// was outside the area stays on that screen instead of flashing Home.
let lastUnserved = false;

export function useNearestStore() {
  const deliveryLocation = useLocationStore((s) => s.location);

  const query = useQuery({ ...nearbyStoresQuery(deliveryLocation), select: firstStore });

  const hasResolved = query.isSuccess;
  const unserved = hasResolved && query.data === null;
  useEffect(() => {
    if (hasResolved) lastUnserved = unserved;
  }, [hasResolved, unserved]);
  const rechecking = !!deliveryLocation && !hasResolved && !query.isError && lastUnserved;

  return {
    storeId: query.data?.id,
    storeName: query.data?.name,
    isLoading: query.isLoading,
    isServiceable: !rechecking && (!deliveryLocation || !hasResolved || query.data !== null),
    serviceability: !deliveryLocation ? 'needs-location' : rechecking ? 'unavailable' : query.isError ? 'error' : !hasResolved ? 'checking' : query.data ? 'available' : 'unavailable',
    isError: query.isError,
    refetch: query.refetch,
  };
}
