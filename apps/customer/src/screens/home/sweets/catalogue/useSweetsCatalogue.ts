import category from '../../../../../../../packages/parivar-catalogue/category.json';
import { useCallback, useMemo } from 'react';
import { useQueries, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { useNearbyStores } from '../../nearby-stores/useNearbyStores';
import { useLocationStore } from '../../../../store/useLocationStore';
import { apiRequest } from '../../../../api/client';
import type { ApiProduct } from '../../../../api/products';

// The generic home preview contains only 48 items from the entire shop. Sweets
// must page its own category or later counters disappear behind grocery rows.
export function sweetsCatalogueQuery(storeId: string) {
 return { queryKey: ['sweets-catalogue', storeId], staleTime: 120_000, gcTime: 30*60_000,
  queryFn: async ({signal}: {signal: AbortSignal}) => {
   const products: ApiProduct[] = [];
   let after: string | null = null;
   for (let page=0;page<5;page++) {
    const data: {products: ApiProduct[]; nextCursor: string | null} = await apiRequest(
     `/stores/${storeId}/catalogue-products?categoryId=${category.categoryId}&subcategoryId=${category.subCategoryId}&limit=60${after ? '&after='+encodeURIComponent(after) : ''}`, {auth:false,signal});
    products.push(...data.products);
    after=data.nextCursor;
    if (!after) return products;
   }
   throw new Error('Sweets catalogue exceeds the current collection limit.');
  }};
}
export function useSweetsCatalogue() {
 const location=useLocationStore(state=>state.location);
 const nearby=useNearbyStores(), client=useQueryClient();
 const stores=useMemo(()=>nearby.data.slice(0,5),[nearby.data]);
 const combined=useCallback((queries: UseQueryResult<ApiProduct[]>[])=>({
  visibleProducts:queries.flatMap(query=>query.data??[]),
  pending:queries.some(query=>query.isPending),error:queries.some(query=>query.isError),
 }),[]);
 const data=useQueries({queries:stores.map(store=>({...sweetsCatalogueQuery(store.id),enabled:!!location})),combine:combined});
 const refetchNearby=nearby.refetch;
 const retry=useCallback(()=>{void refetchNearby();stores.forEach(store=>{void client.invalidateQueries({queryKey:sweetsCatalogueQuery(store.id).queryKey});});},[refetchNearby,stores,client]);
 return {...data,hasLocation:!!location,isLoading:!!location&&(nearby.isPending||data.pending),isError:nearby.isError||data.error,retry};
}
