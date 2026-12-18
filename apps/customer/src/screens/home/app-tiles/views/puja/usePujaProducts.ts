import { useQueries } from '@tanstack/react-query';
import { apiRequest } from '../../../../../api/client';
import { mapApiProduct, type ApiProduct } from '../../../../../api/products';
import { useLocationStore } from '../../../../../store/useLocationStore';
import type { Product } from '../../../products/types';

// Mallige & Puja: real nearby products found by these words, once each, in
// search order. Nothing is padded with samples.
export const PUJA_TERMS = ['mallige', 'jasmine', 'flower', 'garland', 'puja', 'pooja', 'agarbatti', 'camphor', 'kumkum', 'diya'];

export function mergePujaResults(pages: (Product[] | undefined)[]): Product[] {
  const seen = new Set<string>();
  return pages.flatMap(page => page ?? []).filter(product => !seen.has(product.id) && seen.add(product.id) && product.isAvailable !== false);
}

export function usePujaProducts() {
  const location = useLocationStore(state => state.location);
  return useQueries({
    queries: PUJA_TERMS.map(term => ({
      queryKey: ['home', 'tile', 'puja', term, location?.latitude, location?.longitude],
      enabled: !!location,
      staleTime: 120_000,
      queryFn: async () => (await apiRequest<{ products: ApiProduct[] }>(`/browse/search?q=${encodeURIComponent(term)}`, { auth: false })).products.map(mapApiProduct),
    })),
    combine: results => ({
      products: mergePujaResults(results.map(result => result.data)),
      isPending: results.some(result => result.isPending),
      isError: results.every(result => result.isError),
      refetch: () => results.forEach(result => void result.refetch()),
    }),
  });
}
