import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_EXTRA_IMAGES, renamePack, toProductOptions, toBrand, toCatalogueItemLink, toPreorder, toMorningSlot, toExtraImageUrls, validateProductInput } from './productValidation';

const cover = 'https://cdn.example/a.webp';

test('a flavour MRP can be saved on its own with independent stock', () => {
  const variants = [
    { unitType: 'ml' as const, quantity: 200, price: 25 },
    { unitType: 'ml' as const, quantity: 500, price: 0, originalPrice: 50 },
  ];
  const saved = toProductOptions({ variants, options: [
    { name: 'Mango', stockQuantity: 0, priceOverrides: { 'ml:200': { originalPrice: 30 }, 'ml:500': { originalPrice: 60 } } },
    { name: 'Badam', stockQuantity: 4, priceOverrides: { 'ml:200': { price: 27, originalPrice: 32 } } },
  ] });
  assert.deepEqual(saved?.map((flavour) => [flavour.stock_quantity, flavour.price_overrides]), [
    [0, { 'ml:200': { price: 25, original_price: 30 }, 'ml:500': { price: 50, original_price: 60 } }],
    [4, { 'ml:200': { price: 27, original_price: 32 } }],
  ]);
  assert.throws(() => toProductOptions({
    variants,
    options: [{ name: 'Mango', priceOverrides: { 'ml:200': { originalPrice: 24 } } }],
  }), /MRP must be at least the store price/);
});

test('gallery list is cleaned and kept in order', () => {
  assert.equal(toExtraImageUrls({ imageUrl: cover }), undefined);
  assert.deepEqual(toExtraImageUrls({ imageUrl: cover, extraImageUrls: [] }), []);
  assert.deepEqual(
    toExtraImageUrls({ imageUrl: cover, extraImageUrls: [' https://cdn.example/c.webp ', '', cover, 'https://cdn.example/b.webp', 'https://cdn.example/c.webp'] }),
    ['https://cdn.example/c.webp', 'https://cdn.example/b.webp'],
  );
});

test('gallery list rejects bad input', () => {
  assert.throws(() => toExtraImageUrls({ imageUrl: cover, extraImageUrls: ['javascript:alert(1)'] }));
  assert.throws(() => toExtraImageUrls({ imageUrl: null, extraImageUrls: ['https://cdn.example/b.webp'] }));
  const tooMany = Array.from({ length: MAX_EXTRA_IMAGES + 1 }, (_, i) => `https://cdn.example/${i}.webp`);
  assert.throws(() => toExtraImageUrls({ imageUrl: cover, extraImageUrls: tooMany }));
});

test('cut options are chicken-category only and carry a sane bulk threshold', async () => {
  const { toCutOptions } = await import('./productValidation');
  const meat = 'Chicken';
  assert.deepEqual(toCutOptions({ category: meat }), { cut_options_enabled: true, bulk_min_kg: null });
  assert.deepEqual(toCutOptions({ category: meat, cutOptionsEnabled: true, bulkMinKg: 5 }), { cut_options_enabled: true, bulk_min_kg: 5 });
  assert.deepEqual(toCutOptions({ category: meat, cutOptionsEnabled: true, bulkMinKg: null }), { cut_options_enabled: true, bulk_min_kg: null });
  assert.deepEqual(toCutOptions({ category: meat, cutOptionsEnabled: false, bulkMinKg: 5 }), { cut_options_enabled: true, bulk_min_kg: 5 });
  assert.deepEqual(toCutOptions({ category: 'Non Veg', name: 'Broiler Skinless Chicken', cutOptionsEnabled: false }), { cut_options_enabled: true, bulk_min_kg: null });
  assert.deepEqual(toCutOptions({ category: 'Non Veg', name: 'Fish', cutOptionsEnabled: true }), { cut_options_enabled: false, bulk_min_kg: null });
  assert.deepEqual(toCutOptions({ category: 'Vegetables', cutOptionsEnabled: true, bulkMinKg: 5 }), { cut_options_enabled: false, bulk_min_kg: null });
  assert.throws(() => toCutOptions({ category: meat, cutOptionsEnabled: true, bulkMinKg: 0 }));
  assert.throws(() => toCutOptions({ category: meat, cutOptionsEnabled: true, bulkMinKg: 501 }));
});

// The Add/PATCH APIs use these same mappers for the product row and packs.
test('MRP-only product sends a positive default and pack price and preserves the MRP cap', async () => {
  const { toProductRow, toVariantPayload, customerUnitPrice, toVariantMarkups } = await import('./productValidation');
  const input = { storeId: 'store', name: 'Eno', category: 'Grocery', stockStatus: 'in_stock' as const,
    variants: [{ unitType: 'g' as const, quantity: 5, price: 0, originalPrice: 10, stockQuantity: 20, platformMarkup: 2 }] };
  validateProductInput(input);
  assert.equal(input.variants[0].price, 0, 'validation must not overwrite a form draft');
  const row = toProductRow(input);
  const [pack] = toVariantPayload(input.variants);
  assert.equal(row.price, 10);
  assert.equal(pack.price, 10);
  assert.equal(pack.original_price, 10);
  assert.equal(row.original_price, 10);
  assert.equal(pack.stock_quantity, 20);
  assert.equal(customerUnitPrice(pack.price, toVariantMarkups(input.variants)[0].platform_markup, pack.original_price), 10);
});

test('each additional pack resolves its own price and keeps edit identity and stock', async () => {
  const { toVariantPayload } = await import('./productValidation');
  assert.deepEqual(toVariantPayload([
    { id: 'existing', unitType: 'g', quantity: 5, price: 8, originalPrice: 10, stockQuantity: 3 },
    { unitType: 'g', quantity: 10, price: 0, originalPrice: 20 },
    { unitType: 'pc', quantity: 1, price: 5 },
  ]), [
    { id: 'existing', unit_type: 'g', quantity: 5, price: 8, original_price: 10, stock_quantity: 3 },
    { unit_type: 'g', quantity: 10, price: 20, original_price: 20 },
    { unit_type: 'pc', quantity: 1, price: 5, original_price: null },
  ]);
});

test('missing, negative, non-finite and sub-paise prices are rejected before database write', async () => {
  const input = { storeId: 'store', name: 'Eno', category: 'Grocery', stockStatus: 'in_stock' as const };
  for (const amounts of [
    { price: 0 }, { price: 0, originalPrice: 0 }, { price: -1, originalPrice: 10 },
    { price: NaN, originalPrice: 10 }, { price: 0, originalPrice: Infinity },
    { price: 0.001 }, { price: 0, originalPrice: 0.001 },
  ]) {
    assert.throws(() => validateProductInput({ ...input, variants: [{ unitType: 'g', quantity: 5, ...amounts }] }));
  }
  assert.throws(() => validateProductInput({ ...input, variants: [
    { unitType: 'g', quantity: 5, price: 10 }, { unitType: 'g', quantity: 10, price: 0 },
  ] }), /Size 2: enter a store price or MRP/);
});

test('brand: absent leaves it alone, empty or null clears it, only real ids are kept', () => {
  assert.equal(toBrand({}), undefined);
  assert.deepEqual(toBrand({ brandId: null }), { brand_id: null });
  assert.deepEqual(toBrand({ brandId: '' }), { brand_id: null });
  const id = '3f2b8a1c-5d4e-4f6a-9b7c-1d2e3f4a5b6c';
  assert.deepEqual(toBrand({ brandId: id }), { brand_id: id });
  assert.throws(() => toBrand({ brandId: 'amul' }), /brand/i);
});

test('pre-order: off saves only the flag and never checks the pre-order fields', () => {
  assert.equal(toPreorder({}), undefined);
  assert.deepEqual(toPreorder({ preorderEnabled: false, preorderMinQty: 1, preorderLeadDays: 0 }), { preorder_enabled: false });
  assert.deepEqual(toPreorder({ preorderEnabled: false, preorderLeadDays: 99 }), { preorder_enabled: false });
});

test('pre-order: on allows same day to 4 days and 1-999 packs', () => {
  assert.deepEqual(toPreorder({ preorderEnabled: true, preorderMinQty: 5, preorderLeadDays: 0 }),
    { preorder_enabled: true, preorder_min_qty: 5, preorder_lead_days: 0 });
  assert.deepEqual(toPreorder({ preorderEnabled: true, preorderMinQty: 1, preorderLeadDays: 4 }),
    { preorder_enabled: true, preorder_min_qty: 1, preorder_lead_days: 4 });
  assert.throws(() => toPreorder({ preorderEnabled: true, preorderMinQty: 1, preorderLeadDays: 5 }), /notice/);
  assert.throws(() => toPreorder({ preorderEnabled: true, preorderMinQty: 0, preorderLeadDays: 1 }), /minimum/);
});

test('catalogue item link: absent leaves it, empty clears it, only real ids are kept', () => {
  assert.equal(toCatalogueItemLink({}), undefined);
  assert.deepEqual(toCatalogueItemLink({ catalogueItemId: null }), { catalogue_item_id: null });
  const id = '3f2b8a1c-5d4e-4f6a-9b7c-1d2e3f4a5b6c';
  assert.deepEqual(toCatalogueItemLink({ catalogueItemId: id }), { catalogue_item_id: id });
  assert.throws(() => toCatalogueItemLink({ catalogueItemId: 'Maggi' }), /suggestions/);
});


test('flavour galleries retain order, normalize duplicates and support explicit clearing', () => {
  const base = { name: 'Mango', imageUrl: cover };
  assert.deepEqual(toProductOptions({ options: [{ ...base, extraImageUrls: [' https://cdn.example/b.webp ', cover, 'https://cdn.example/b.webp'] }] })?.[0]?.extra_image_urls, ['https://cdn.example/b.webp']);
  assert.equal(toProductOptions({ options: [base] })?.[0]?.extra_image_urls, undefined);
  assert.deepEqual(toProductOptions({ options: [{ ...base, extraImageUrls: [] }] })?.[0]?.extra_image_urls, []);
  assert.throws(() => toProductOptions({ options: [{ name: 'Mango', extraImageUrls: ['https://cdn.example/b.webp'] }] }));
  assert.throws(() => toProductOptions({ options: [{ ...base, extraImageUrls: ['javascript:alert(1)'] }] }));
  assert.throws(() => toProductOptions({ options: [{ ...base, extraImageUrls: Array.from({ length: 8 }, (_, i) => `https://cdn.example/${i}.webp`) }] }));
});

test('morning slot: optional flag, never on a pre-order-only product', () => {
  assert.equal(toMorningSlot({}), undefined);
  assert.deepEqual(toMorningSlot({ morningSlot: true }), { morning_slot: true });
  assert.deepEqual(toMorningSlot({ morningSlot: true, preorderEnabled: true }), { morning_slot: false });
  assert.deepEqual(toMorningSlot({ morningSlot: false }), { morning_slot: false });
  assert.throws(() => toMorningSlot({ morningSlot: 'yes' as unknown as boolean }), /true or false/);
});

test('resizing a pack keeps each type\'s price and tick for it', () => {
  const types = [{ name: 'Steaks', isAvailable: true, priceOverrides: { 'kg:1': { price: 920 } } }];
  assert.deepEqual(renamePack(types, 'kg:1', 'kg:1.5')[0].priceOverrides, { 'kg:1.5': { price: 920 } });
  assert.equal(renamePack(types, 'g:500', 'g:500'), types);
});

test("a type's own sizes are checked like the product's and saved with price, extra and stock", () => {
  const kilo = { unitType: 'kg' as const, quantity: 1, price: 920, platformMarkup: 15, stockQuantity: 4 };
  const save = (packs: object[]) => toProductOptions({ options: [{ name: 'Steaks', packs: packs as (typeof kilo)[] }] })![0].packs;
  assert.deepEqual(save([kilo]), [{ unit_type: 'kg', quantity: 1, price: 920, original_price: null, stock_quantity: 4, platform_markup: 15 }]);
  assert.deepEqual(save([]), []);
  assert.equal('packs' in toProductOptions({ options: [{ name: 'Steaks' }] })![0], false);
  assert.throws(() => save([kilo, kilo]), /Type "Steaks": each size can only be listed once/);
  assert.throws(() => save([{ ...kilo, stockQuantity: undefined }]), /enter packs in stock/);
  assert.throws(() => save([{ ...kilo, price: 0 }]), /Type "Steaks": size 1: enter a store price/);
  assert.throws(() => save([{ ...kilo, quantity: 0 }]), /quantity must be positive/);
});
