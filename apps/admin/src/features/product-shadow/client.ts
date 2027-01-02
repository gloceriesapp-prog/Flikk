// Browser-side calls for product shadows and background removal. fetch is a
// parameter so tests can check the exact requests.
type Fetch = typeof fetch;

async function send<T>(fetcher: Fetch, url: string, method: string, body: unknown): Promise<T> {
  const response = await fetcher(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data?.error === 'string' ? data.error : 'Request failed.');
  return data as T;
}

export const setProductShadow = (ids: string[], enabled: boolean, fetcher: Fetch = fetch) =>
  send<{ updated: string[] }>(fetcher, '/api/products/shadow', 'PATCH', { ids, enabled });

export const setGlobalShadows = (enabled: boolean, fetcher: Fetch = fetch) =>
  send<{ enabled: boolean; updatedAt: string | null }>(fetcher, '/api/product-shadows', 'PUT', { enabled });

export const makeCutout = (sourceUrl: string, fetcher: Fetch = fetch) =>
  send<{ url: string; sourceUrl: string }>(fetcher, '/api/product-images/cutout', 'POST', { sourceUrl });

// The same photo with a leftover rim of its old background taken off.
export const makeCleanEdges = (sourceUrl: string, fetcher: Fetch = fetch) =>
  send<{ url: string; sourceUrl: string }>(fetcher, '/api/product-images/cutout', 'POST', { sourceUrl, mode: 'clean' });

// "Use cutout": the cut-out becomes the cover, the old photo is kept to undo.
// "Use original": the original back as the cover (originalImageUrl null).
export const setProductImage = (productId: string, imageUrl: string, originalImageUrl: string | null, fetcher: Fetch = fetch) =>
  send<{ imageUrl: string; imageHasAlpha: boolean; originalImageUrl: string | null }>(fetcher, `/api/products/${productId}/image`, 'PATCH', { imageUrl, originalImageUrl });

export interface QueueResult<T> { id: string; ok: boolean; value?: T; error?: string }

// Runs a task per item, one at a time (the rembg server is single-box), and
// reports every item. A failure is recorded and the queue moves on.
export async function runQueue<I extends { id: string }, T>(items: I[], task: (item: I) => Promise<T>,
  onProgress?: (done: number, total: number) => void): Promise<QueueResult<T>[]> {
  const results: QueueResult<T>[] = [];
  for (const item of items) {
    try {
      results.push({ id: item.id, ok: true, value: await task(item) });
    } catch (error) {
      results.push({ id: item.id, ok: false, error: error instanceof Error ? error.message : 'Failed.' });
    }
    onProgress?.(results.length, items.length);
  }
  return results;
}

// Bulk "Remove background": make the cut-out, then swap it in. The product is
// only changed when its cut-out succeeded; products without a photo are skipped.
export function bulkRemoveBackground(products: { id: string; imageUrl?: string; originalImageUrl?: string }[],
  onProgress?: (done: number, total: number) => void, fetcher: Fetch = fetch) {
  return runQueue(products, async product => {
    if (!product.imageUrl) throw new Error('No photo.');
    const cutout = await makeCutout(product.originalImageUrl ?? product.imageUrl, fetcher);
    return setProductImage(product.id, cutout.url, product.originalImageUrl ?? product.imageUrl, fetcher);
  }, onProgress);
}
