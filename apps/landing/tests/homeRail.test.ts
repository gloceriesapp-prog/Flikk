import { test } from 'node:test';
import assert from 'node:assert/strict';
import { railAvailable, railNeedsChoice, railPricing, railVariant, formatRupees } from '../src/components/home/products/railProduct';
import { allowedRoute, publicRoute } from '../src/features/commerce/server/policy';
import type { Product } from '../src/features/commerce/types';

const product = (over: Partial<Product> = {}): Product => ({
  id: 'p1',
  store_id: 's1',
  name: 'Papaya',
  category: 'Fruits & Vegetables',
  price: 60,
  original_price: 75,
  image_url: null,
  product_variants: [],
  ...over,
});
const variant = (id: string, price: number, original_price: number | null, is_default = false, stock_quantity?: number | null) =>
  ({ id, unit_type: 'kg', quantity: 1, price, original_price, is_default, stock_quantity });

test('rail price uses the default pack, its MRP and a rounded discount', () => {
  const p = product({ product_variants: [variant('a', 120, 150), variant('b', 50, 60, true)] });
  assert.deepEqual(railPricing(p, railVariant(p)), { price: 50, mrp: 60, discountPercent: 17 });
  assert.equal(railVariant(p, 'a')?.id, 'a');
});

test('no discount when MRP is missing, equal or lower', () => {
  assert.deepEqual(railPricing(product({ original_price: null }), undefined), { price: 60, mrp: null, discountPercent: null });
  assert.deepEqual(railPricing(product({ original_price: 60 }), undefined), { price: 60, mrp: null, discountPercent: null });
  assert.deepEqual(railPricing(product({ original_price: 40 }), undefined), { price: 60, mrp: null, discountPercent: null });
  assert.deepEqual(railPricing(product(), undefined), { price: 60, mrp: 75, discountPercent: 20 });
});

test('sold-out and choice rules match the shop card', () => {
  assert.equal(railAvailable(product({ stock_status: 'out_of_stock' }), undefined), false);
  assert.equal(railAvailable(product(), variant('a', 10, null, true, 0)), false);
  assert.equal(railAvailable(product(), undefined), true);
  assert.equal(railNeedsChoice(product({ serving_options: ['chilled', 'room_temperature'] })), true);
  assert.equal(railNeedsChoice(product({ serving_options: ['chilled'] })), false);
  assert.equal(railNeedsChoice(product({ product_options: [{ id: 'o', name: 'Spicy', is_available: true }] })), true);
  assert.equal(formatRupees(60), '₹60');
  assert.equal(formatRupees(59.5), '₹59.50');
});

test('home category groups are a public, read-only gateway route', () => {
  assert.equal(allowedRoute('category-sections', 'GET'), true);
  assert.equal(allowedRoute('category-sections', 'POST'), false);
  assert.equal(publicRoute('category-sections'), true);
});
