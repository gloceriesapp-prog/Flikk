// Mirrors the signed-in customer's cart to PUT /cart so the backend can send
// a reminder when it sits untouched for a day (backend migration
// 20261207090000). Product IDs and quantities only; names and prices on the
// server always come from the catalogue. Guests are never synced.
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { apiRequest } from '../../api/client';
import { useAuthStore } from '../../store/useAuthStore';
import { useCartStore, type CartItem } from '../../store/useCartStore';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const CART_SYNC_DELAY_MS = 2000;

// One line per product (flavours/cuts of a product share its id).
export function cartSyncPayload(items: CartItem[]) {
  const quantities = new Map<string, number>();
  for (const item of items) {
    const productId = item.productId ?? item.id;
    if (UUID.test(productId) && item.quantity > 0)
      quantities.set(productId, (quantities.get(productId) ?? 0) + item.quantity);
  }
  return { items: [...quantities].slice(0, 100).map(([productId, quantity]) => ({ productId, quantity: Math.min(quantity, 9999) })) };
}

let lastSent: string | null = null;
async function send(force = false) {
  const { accessToken, isGuest, customerId } = useAuthStore.getState();
  if (!accessToken || isGuest || !customerId) return;
  const body = JSON.stringify(cartSyncPayload(useCartStore.getState().items));
  const key = `${customerId}:${body}`;
  if (!force && key === lastSent) return;
  try {
    await apiRequest('/cart', { method: 'PUT', body: JSON.parse(body) });
    lastSent = key;
  } catch {
    // Best effort: the next change or foreground retries. Never blocks shopping.
  }
}

export function CartSync() {
  const customerId = useAuthStore((s) => (s.isGuest ? null : s.customerId));
  useEffect(() => {
    if (!customerId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = (force = false) => {
      clearTimeout(timer);
      timer = setTimeout(() => void send(force), CART_SYNC_DELAY_MS);
    };
    schedule(true);
    const stopCart = useCartStore.subscribe((state, previous) => {
      if (state.items !== previous.items) schedule();
    });
    // The server keeps the reminder clock for an unchanged cart, so a
    // foreground re-sync is safe and restores a mirror cleared by an order.
    const stopApp = AppState.addEventListener('change', (next) => { if (next === 'active') schedule(true); });
    return () => { clearTimeout(timer); stopCart(); stopApp.remove(); };
  }, [customerId]);
  return null;
}
