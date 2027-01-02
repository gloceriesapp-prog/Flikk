import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../../api/client';
import { mapApiProduct, type ApiProduct } from '../../../api/products';
import { useLocationStore } from '../../../store/useLocationStore';
import type { Product } from '../products/types';

// The tall card's products with this pin's prices, from the server. Empty while
// loading, if none deliver here, or on an older server without the route.
export function useDealProducts(ids: string[]): Product[] {
  const location = useLocationStore(state => state.location);
  const key = ids.join(',');
  const { data } = useQuery({
    queryKey: ['home', 'deal-grid', key, location?.latitude, location?.longitude],
    queryFn: async () => (await apiRequest<ApiProduct[]>(`/browse/selection?ids=${key}`, { auth: false })).map(mapApiProduct) as Product[],
    enabled: !!location && ids.length > 0,
  });
  return (data ?? []).filter(product => product.isAvailable !== false);
}
