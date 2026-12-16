import { useEffect } from 'react';
import { create } from 'zustand';
import { registerAccountReset } from '../../../features/account-session/accountCache';
import type { CartAvailability } from '../../../api/checkout';
import { cartIdentity } from '../../../store/cartIdentity';
import { useCartStore, type CartItem } from '../../../store/useCartStore';

type Line = CartAvailability['lines'][number];

// Lines that can never be bought as they are: the cart drops them and says so.
// Everything else (shop closed, stock being updated, too many) stays and shows
// its own message on the row.
export const REMOVED_STATUSES = new Set(['OUT_OF_STOCK', 'PRODUCT_UNAVAILABLE']);

// The availability line for one cart item (same identity the server checked).
export function availabilityLineFor(item: CartItem, lines: Line[] | undefined) {
  const identity = cartIdentity(item);
  return lines?.find(line => line.product_id === identity.productId && line.variant_id === (identity.variantId ?? null)
    && (line.option_id ?? null) === (identity.optionId ?? null) && (line.cut_size ?? null) === (identity.cutSize ?? null)
    && (!identity.serving || line.serving === identity.serving));
}

export function outOfStockItems(items: CartItem[], lines: Line[] | undefined) {
  return items.filter(item => REMOVED_STATUSES.has(availabilityLineFor(item, lines)?.status ?? ''));
}

// Row copy without stock counts: a customer sees that it is short, not how many.
export function rowStockMessage(line: Line | undefined) {
  if (!line || line.eligible || line.status === 'STORE_CLOSED') return null;
  if (line.status === 'INSUFFICIENT_STOCK') return 'Not enough in stock. Reduce the quantity.';
  return line.message ?? 'Unavailable';
}

export function outOfStockNotice(names: string[]) {
  if (!names.length) return null;
  if (names.length === 1) return `${names[0]} is out of stock and was removed from your cart.`;
  return `${names.length} items are out of stock and were removed from your cart: ${names.join(', ')}.`;
}

// Retain display snapshots before removal so the modal can show photo, pack and price.
const useRemovedNotice = create<{ items: CartItem[]; add: (items: CartItem[]) => void; clear: () => void }>((set) => ({
  items: [],
  add: (items) => set(state => ({items:[...new Map([...state.items,...items].map(item=>[item.id,{...item}])).values()]})),
  clear: () => set({ items: [] }),
}));

registerAccountReset(() => useRemovedNotice.getState().clear());

// Removes out-of-stock lines once a fresh check (not the previous cart's
// placeholder result) confirms them, and remembers their names for the notice.
export function useRemoveOutOfStock(data: CartAvailability | undefined, fresh: boolean) {
  const removedItems = useRemovedNotice((state) => state.items);
  const dismiss = useRemovedNotice((state) => state.clear);
  useEffect(() => {
    if (!data || !fresh) return;
    const gone = outOfStockItems(useCartStore.getState().items, data.lines);
    if (!gone.length) return;
    const { removeItem } = useCartStore.getState();
    useRemovedNotice.getState().add(gone);
    gone.forEach(item => removeItem(item.id));
  }, [data, fresh]);
  return { removed: removedItems.map(item => item.name), removedItems, dismiss };
}
