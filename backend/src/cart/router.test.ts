import { describe, expect, it } from 'vitest';
import { cartItems, MAX_CART_LINES } from './router.js';
import { pushData } from '../notifications/worker.js';

const id = '00000000-0000-4000-8000-000000003e01';
describe('cart sync input', () => {
  it('accepts product ids and whole quantities', () => {
    expect(cartItems({ items: [{ productId: id, quantity: 2 }] })).toEqual([{ productId: id, quantity: 2 }]);
    expect(cartItems({ items: [] })).toEqual([]);
  });
  it('rejects anything else', () => {
    for (const items of [null, 'x', [{ productId: 'nope', quantity: 1 }], [{ productId: id, quantity: 0 }], [{ productId: id, quantity: 1.5 }],
      [{ productId: id, quantity: 10000 }], Array.from({ length: MAX_CART_LINES + 1 }, () => ({ productId: id, quantity: 1 }))])
      expect(() => cartItems({ items })).toThrow('Invalid cart.');
  });
  it('a cart reminder push opens the cart', () => {
    expect(pushData({ id: 'n1', customer_id: 'c1', order_id: null, trip_id: null, event: 'cart-reminder' }))
      .toEqual({ type: 'cart', customer_id: 'c1', notification_id: 'n1' });
  });
});
