import type { CartItem } from '../../store/useCartStore';

/** Newest first, one thumbnail per product. Old drafts and removals backfill
 * from actual cart lines; the preview never changes quantities or cart order. */
export function cartPreviewItems(items: readonly CartItem[], recentItemIds: readonly string[] = []): CartItem[] {
  const byId = new Map(items.map(item => [item.id, item]));
  const ids = [...recentItemIds].reverse().concat([...items].reverse().map(item => item.id));
  const seen = new Set<string>();
  const result: CartItem[] = [];
  for (const id of ids) {
    const item = byId.get(id);
    if (!item || item.quantity <= 0) continue;
    const product = `${item.storeId}:${item.productId || item.id}`;
    if (seen.has(product)) continue;
    seen.add(product);
    result.push(item);
    if (result.length === 3) break;
  }
  return result;
}
