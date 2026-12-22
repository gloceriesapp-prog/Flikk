import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../../api/client';
import { mapApiProduct, type ApiProduct } from '../../../api/products';
import { useCartStore } from '../../../store/useCartStore';
import { useLocationStore } from '../../../store/useLocationStore';
import { useEverydayEssentials } from '../../home/everyday-essentials/useEverydayEssentials';
import { recommendationInStock } from './recommendationInStock';

// The newest-20 Home preview is not a full recommendation pool. Reuse it
// first, then fill short shelves with bounded, cached cart-store inventory.
export function useCartRecommendationProducts() {
  const preview = useEverydayEssentials();
  const items = useCartStore(state => state.items);
  const pin = useLocationStore(state => state.location);
  const stores = [...new Set(items.map(item => item.storeId).filter(Boolean))].sort().slice(0, 3);
  const excluded = new Set(items.map(item => item.productId ?? item.id.split('::')[0]));
  const needsMore = (preview.data ?? []).filter(product => recommendationInStock(product) && !excluded.has(product.id)).length < 7;
  const extra = useQuery({
    queryKey: ['cart', 'recommendation-products', stores, pin?.latitude, pin?.longitude],
    enabled: stores.length > 0 && !!pin && needsMore,
    staleTime: 60_000,
    gcTime: 30 * 60_000,
    queryFn: async ({signal}) => {
      const pages = await Promise.all(stores.map(store => apiRequest<ApiProduct[]>(`/stores/${encodeURIComponent(store)}/products?limit=60`, {auth:false,signal})));
      return pages.flat().map(mapApiProduct);
    },
  });
  return { ...preview, data: [...new Map([...(preview.data ?? []), ...(extra.data ?? [])].map(product => [product.id, product])).values()] };
}
