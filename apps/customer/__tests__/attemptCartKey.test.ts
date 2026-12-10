import { attemptCartKey } from '../src/store/cartIdentity';

// Checkout saves an attempt with this key and payment recovery compares it
// before clearing a paid cart; a mismatch left paid carts full (2026-12-09).
const items = [{ id: 'p1', productId: 'p1', quantity: 2, price: 40 }];

it('builds the same key for the same cart, promo and tip', () => {
  expect(attemptCartKey(items, 'SAVE10', 0)).toBe(attemptCartKey([...items], 'SAVE10', 0));
  expect(attemptCartKey(items, undefined, 0)).toBe(attemptCartKey(items, null, 0));
});

it('includes the tip, so a changed tip is a different cart', () => {
  expect(JSON.parse(attemptCartKey(items, null, 0))).toHaveProperty('tip', 0);
  expect(attemptCartKey(items, null, 20)).not.toBe(attemptCartKey(items, null, 0));
});
