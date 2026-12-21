import { useCallback, useMemo, useRef } from 'react';
import { useQueries, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { useLocationStore } from '../../../store/useLocationStore';
import type { ApiProduct } from '../../../api/products';
import { useNearbyStores } from '../nearby-stores/useNearbyStores';
import { inventoryPreviewQuery } from '../loading/inventoryQuery';
import type { HomeContentKey } from '../content/contracts';

const EMPTY_PRODUCTS: ApiProduct[] = [];

// Query's combine structurally shares unchanged products. A fetch-status update
// must not clone every product and invalidate every card's memo boundary.
export function useNearbyGroceryInventory(tabKey?: HomeContentKey, enabled = true) {
  const client = useQueryClient();
  const location = useLocationStore(state => state.location);
  const nearby = useNearbyStores();
  const candidates = useMemo(() => nearby.data.slice(0, 5), [nearby.data]);
  const mappedByStoreRef = useRef(new Map<string, { source: ApiProduct[]; isOpen: boolean; mapped: ApiProduct[] }>());
  const prevVisibleRef = useRef<{ storeIds: string; arrays: ApiProduct[][]; combined: ApiProduct[] } | null>(null);
  const combine = useCallback((queries: UseQueryResult<ApiProduct[]>[]) => {
    const mappedByStore = mappedByStoreRef.current;
    const storeIds = candidates.map((store) => `${store.id}:${store.isOpen ? 1 : 0}`).join('|');
    const arrays: ApiProduct[][] = [];
    const inventory = candidates.map((store, index) => {
      const products = queries[index]?.data ?? EMPTY_PRODUCTS;
      const cached = mappedByStore.get(store.id);
      let mapped: ApiProduct[];
      if (cached && cached.source === products && cached.isOpen === store.isOpen) {
        mapped = cached.mapped;
      } else {
        // Closed-shop and sold-out products remain browsable; checkout enforces stock.
        mapped = products.map((product) => ({
          ...product,
          stores: product.stores ? { ...product.stores, is_active: product.stores.is_active ?? store.isOpen } : product.stores,
        }));
        mappedByStore.set(store.id, { source: products, isOpen: store.isOpen, mapped });
      }
      arrays.push(mapped);
      return { store, products };
    });
    const prev = prevVisibleRef.current;
    const same = prev
      && prev.storeIds === storeIds
      && prev.arrays.length === arrays.length
      && prev.arrays.every((arr, idx) => arr === arrays[idx]);
    const visibleProducts = same ? prev.combined : arrays.flat();
    if (!same) prevVisibleRef.current = { storeIds, arrays, combined: visibleProducts };
    return {
      inventory,
      visibleProducts,
      pending: queries.some(query => query.isPending),
      error: queries.some(query => query.isError),
    };
  }, [candidates]);
  const combined = useQueries({
    queries: candidates.map(store => ({ ...inventoryPreviewQuery(store.id, tabKey), enabled: enabled && !!location })),
    combine,
  });
  const refetchNearby = nearby.refetch;
  const retry = useCallback(() => {
    if (!location || !enabled) return;
    void refetchNearby();
    candidates.forEach(store => { void client.refetchQueries({ queryKey: inventoryPreviewQuery(store.id, tabKey).queryKey, exact: true }); });
  }, [location, enabled, refetchNearby, candidates, client, tabKey]);
  const isLoading = enabled && !!location && (nearby.isPending || (combined.pending && combined.visibleProducts.length === 0));
  const isError = nearby.isError || combined.error;
  return useMemo(() => ({ hasLocation: location !== null, inventory: combined.inventory, visibleProducts: combined.visibleProducts,
    isLoading, isError, retry }), [location, combined.inventory, combined.visibleProducts, isLoading, isError, retry]);
}
