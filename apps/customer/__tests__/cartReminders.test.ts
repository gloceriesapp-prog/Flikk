import { cartSyncPayload } from '../src/features/cart-reminders/cartSync';
import { customerNotificationTarget } from '../src/features/notifications/target';
import type { CartItem } from '../src/store/useCartStore';

const rice = '00000000-0000-4000-8000-000000003e01';
const line = (over: Partial<CartItem>): CartItem => ({ id: rice, name: 'Rice', weight: '1 kg', price: 62.5, quantity: 1, storeId: 's', ...over });

it('syncs one line per product with summed quantities, never names or prices', () => {
  const payload = cartSyncPayload([
    line({ id: `${rice}:mango`, productId: rice, quantity: 2 }),
    line({ id: `${rice}:plain`, productId: rice, quantity: 1 }),
    line({ id: 'local-only', quantity: 4 }),
  ]);
  expect(payload).toEqual({ items: [{ productId: rice, quantity: 3 }] });
  expect(JSON.stringify(payload)).not.toMatch(/Rice|62\.5/);
  expect(cartSyncPayload([])).toEqual({ items: [] });
});

it('a cart reminder push is a safe, typed target that opens the cart', () => {
  const ids = { customer_id: '00000000-0000-4000-8000-000000003c01', notification_id: '00000000-0000-4000-8000-000000003901' };
  expect(customerNotificationTarget({ type: 'cart', ...ids })).toEqual({ type: 'cart', ...ids });
  expect(customerNotificationTarget({ type: 'cart', customer_id: 'x', notification_id: ids.notification_id })).toBeNull();
  expect(customerNotificationTarget({ type: 'Checkout', ...ids })).toBeNull();
});
