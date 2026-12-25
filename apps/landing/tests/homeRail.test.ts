import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isAvailable, needsChoice, pricingOf, variantOf, formatRupees, missingChoice, cartLine, hasAvailablePack } from '../src/features/commerce/product/model';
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
  assert.deepEqual(pricingOf(p, variantOf(p)), { price: 50, mrp: 60, discountPercent: 17 });
  assert.equal(variantOf(p, 'a')?.id, 'a');
});

test('no discount when MRP is missing, equal or lower', () => {
  assert.deepEqual(pricingOf(product({ original_price: null }), undefined), { price: 60, mrp: null, discountPercent: null });
  assert.deepEqual(pricingOf(product({ original_price: 60 }), undefined), { price: 60, mrp: null, discountPercent: null });
  assert.deepEqual(pricingOf(product({ original_price: 40 }), undefined), { price: 60, mrp: null, discountPercent: null });
  assert.deepEqual(pricingOf(product(), undefined), { price: 60, mrp: 75, discountPercent: 20 });
});

test('sold-out and choice rules match the shop card', () => {
  assert.equal(isAvailable(product({ stock_status: 'out_of_stock' }), undefined), false);
  assert.equal(isAvailable(product(), variant('a', 10, null, true, 0)), false);
  assert.equal(isAvailable(product(), undefined), true);
  assert.equal(needsChoice(product({ serving_options: ['chilled', 'room_temperature'] })), true);
  assert.equal(needsChoice(product({ serving_options: ['chilled'] })), false);
  assert.equal(needsChoice(product({ product_options: [{ id: 'o', name: 'Spicy', is_available: true }] })), true);
  assert.equal(formatRupees(60), '₹60');
  assert.equal(formatRupees(59.5), '₹59.50');
});

test('home category groups are a public, read-only gateway route', () => {
  assert.equal(allowedRoute('category-sections', 'GET'), true);
  assert.equal(allowedRoute('category-sections', 'POST'), false);
  assert.equal(publicRoute('category-sections'), true);
});

test('a flavour must be chosen, and its own price applies', () => {
  const p = product({
    product_variants: [variant('a', 100, null, true)],
    product_options: [{ id: 'o', name: 'Spicy', is_available: true, customer_prices: { a: { price: 130 } } }],
  });
  assert.equal(missingChoice(p, {}), 'Choose a flavour');
  assert.equal(missingChoice(p, { optionId: 'o' }), null);
  assert.equal(cartLine(p, { optionId: 'o' }).price, 130);
  assert.notEqual(cartLine(p, { optionId: 'o' }).key, cartLine(p).key);
});

test('one sold-out default pack does not sell out the whole product', () => {
  const p = product({ product_variants: [variant('a', 10, null, true, 0), variant('b', 6, null, false, 5)] });
  assert.equal(hasAvailablePack(p), true);
  assert.equal(hasAvailablePack(product({ product_variants: [variant('a', 10, null, true, 0)] })), false);
});

test('a flavour price on a product without packs uses the server "base" key', () => {
  const p = product({ product_options: [{ id: 'o', name: 'Spicy', is_available: true, customer_prices: { base: { price: 90 } } }] });
  assert.equal(cartLine(p, { optionId: 'o' }).price, 90);
});

test('the home layout is a public, read-only gateway route', () => {
  assert.equal(allowedRoute('app-config/web-home', 'GET'), true);
  assert.equal(allowedRoute('app-config/web-home', 'PUT'), false);
  assert.equal(allowedRoute('app-config', 'GET'), false);
  assert.equal(publicRoute('app-config/web-home'), true);
});

test('a flavour with its own pack sizes uses those sizes and prices', () => {
  const p = product({
    product_variants: [variant('a', 100, null, true)],
    product_options: [{ id: 'mango', name: 'Mango', is_available: true, packs: [variant('m', 140, null, true)] }],
  });
  const line = cartLine(p, { optionId: 'mango', variantId: 'a' });
  assert.equal(line.variant_id, 'm');
  assert.equal(line.price, 140);
});
