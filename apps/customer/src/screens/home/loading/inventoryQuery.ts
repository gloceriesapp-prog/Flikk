import { onlineManager, queryOptions, type QueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../api/client';
import type { ApiProduct } from '../../../api/products';

import type { HomeContentKey } from '../content/contracts';
export type PreviewTab = HomeContentKey;

// Prefetch and visible shelves must use precisely the same key and policy.
// Never prefetch full catalogues: these endpoints return bounded previews.
export function inventoryPreviewQuery(storeId: string, tab?: PreviewTab) {
  return queryOptions({
    queryKey: ['home', 'groceries', 'store-inventory', storeId, tab ?? 'legacy-preview'],
    queryFn: ({ signal }) => apiRequest<ApiProduct[]>(
      tab ? `/stores/${storeId}/home-preview?tab=${tab}` : `/stores/${storeId}/products?limit=48`,
      { auth: false, signal },
    ),
    staleTime: 120_000,
    gcTime: 30 * 60_000,
  });
}

export async function warmInventoryPreviews(
  client: QueryClient,
  storeIds: string[],
  tabs: PreviewTab[],
  stopped: () => boolean,
  policy: { includeLegacy?: boolean; maxRequests?: number; onProducts?: (products: ApiProduct[]) => void } = {},
) {
  let requests = 0;
  const budget = Math.min(4, Math.max(0, policy.maxRequests ?? 4));
  const scopes = policy.includeLegacy === false ? [...new Set(tabs)] : [undefined, ...new Set(tabs)];
  for (const tab of scopes) {
    for (const storeId of [...new Set(storeIds)].slice(0, 2)) {
      if (stopped() || !onlineManager.isOnline() || requests >= budget) return;
      const options = inventoryPreviewQuery(storeId, tab);
      const cached = client.getQueryState(options.queryKey);
      // Do not refresh every warmed scope on every foreground transition.
      // Stale previews refresh on demand; stock signals still invalidate them.
      if (cached?.data !== undefined && !cached.isInvalidated) {
        policy.onProducts?.(cached.data);
        continue;
      }
      requests++;
      await client.prefetchQuery({ ...options, retry: false });
      if (client.getQueryState(options.queryKey)?.status === 'error') return;
      if (!stopped()) {
        const data = client.getQueryData(options.queryKey);
        if (data) policy.onProducts?.(data);
      }
    }
  }
}
