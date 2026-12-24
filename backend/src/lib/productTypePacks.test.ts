// Anjal: 500 g and 1 kg. Steaks: its own 750 g and 1 kg, own prices and stock.
// Masala shares the product's sizes, as every flavour did before.
import { describe, expect, it } from 'vitest';
import { applyCustomerPrices, withoutMarkup } from './customerPrice.js';
import { checkoutAvailability, type EligibilityProduct } from './checkoutEligibility.js';
import { priceCheckoutItems, type CheckoutProduct } from './checkoutItems.js';
import { mapApiProduct, type ApiProduct } from '../../../apps/customer/src/api/products';
import { flavourPacks, flavourPrice, productForOption } from '../../../apps/customer/src/components/FlavourPicker/flavourPricing';
import { flavourChoices, initialFlavourChoice, MAIN_PRODUCT_CHOICE } from '../../../apps/customer/src/components/ProductDetailSheet/flavourSelection';

const uuid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const [id, steaks, masala, half, kilo, big, ownKilo] = [1, 2, 3, 4, 5, 6, 7].map(uuid) as [string, string, string, string, string, string, string];
const pack = (packId: string, unit_type: string, quantity: number, price: number, extra: object = {}) =>
  ({ id: packId, unit_type, quantity, price, original_price: null, is_default: false, platform_markup: 0, stock_quantity: 9, option_id: null, ...extra });
const anjal = { id, store_id: 'store', name: 'Anjal', category: 'Fish', unit: '500 g', price: 400, is_in_stock: true, stock_status: 'in_stock', stock_quantity: 25, stock_tracking_enabled: true,
  product_variants: [
    pack(big, 'g', 750, 700, { option_id: steaks, is_default: true, stock_quantity: 3, platform_markup: 10 }),
    pack(ownKilo, 'kg', 1, 920, { option_id: steaks, stock_quantity: 4 }),
    pack(half, 'g', 500, 400, { is_default: true }), pack(kilo, 'kg', 1, 780)],
  product_options: [{ id: steaks, name: 'Steaks', is_available: true, stock_quantity: null, price_overrides: {}, sort_order: 0, image_url: null },
    { id: masala, name: 'Masala', is_available: true, stock_quantity: null, price_overrides: { 'kg:1': { price: 800 } }, sort_order: 1, image_url: null }] };
const checkout = anjal as unknown as CheckoutProduct;
const line = (option_id: string | null, variant_id: string | null, quantity = 1) => ({ product_id: id, variant_id, option_id, quantity });
const sold = (option: string | null, variant: string | null) => {
  const [item] = priceCheckoutItems([line(option, variant)], [checkout]);
  return [item!.variant_id, item!.unit_at_order, item!.unit_price_at_order, item!.store_unit_price];
};
const app = (row: object = anjal) => mapApiProduct(applyCustomerPrices(row) as unknown as ApiProduct);

describe('checkout', () => {
  it('sells a type in its own sizes and everything else in the product sizes', () => {
    expect(sold(steaks, big)).toEqual([big, '750 g', 710, 700]);
    expect(sold(steaks, ownKilo)).toEqual([ownKilo, '1 kg', 920, 920]);
    expect(sold(null, kilo)).toEqual([kilo, '1 kg', 780, 780]);
    expect(sold(null, null)).toEqual([half, '500 g', 400, 400]);
    expect(sold(masala, kilo)).toEqual([kilo, '1 kg', 800, 800]);
  });
  it("turns an older app's shared size into the type's own, and refuses the rest", () => {
    expect(sold(steaks, kilo)).toEqual([ownKilo, '1 kg', 920, 920]);
    for (const [option, variant] of [[steaks, half], [steaks, null], [null, big], [masala, big]] as const)
      expect(() => priceCheckoutItems([line(option, variant)], [checkout])).toThrow('no longer available');
  });
  it('checks the stock of the row that is sold', () => {
    const product = { ...anjal, approval_status: 'approved' } as unknown as EligibilityProduct;
    const status = (...args: Parameters<typeof line>) => checkoutAvailability([line(...args)], [product], [], null, new Set()).lines[0]!.status;
    expect(status(steaks, big, 4)).toBe('INSUFFICIENT_STOCK');
    expect(status(steaks, kilo, 5)).toBe('INSUFFICIENT_STOCK');
    expect([status(steaks, half), status(null, big), status(steaks, null)]).toEqual(['PACK_UNAVAILABLE', 'PACK_UNAVAILABLE', 'PACK_UNAVAILABLE']);
    // Past every size check: only the missing shop is left.
    expect([status(steaks, big, 3), status(null, kilo, 9), status(null, null)]).toEqual(['STORE_UNAVAILABLE', 'STORE_UNAVAILABLE', 'STORE_UNAVAILABLE']);
  });
});

describe('what customers and stores see', () => {
  it('shows each choice in its own sizes', () => {
    const product = app();
    const shown = flavourChoices(product).flatMap((choice) => flavourPacks(productForOption(product, choice))
      .map((size) => [choice.name, size.label, flavourPrice(product, choice, { ...size, id: size.id! }).price, size.availableQuantity]));
    expect(shown).toEqual([['Anjal', '500 g', 400, 9], ['Anjal', '1 kg', 780, 9], ['Steaks', '750 g', 710, 3], ['Steaks', '1 kg', 920, 4], ['Masala', '500 g', 400, 9], ['Masala', '1 kg', 800, 9]]);
    const page = productForOption(product, product.options![0]);
    expect([page.defaultVariantId, page.weight, flavourPrice(page, product.options![0]).price]).toEqual([big, '750 g', 710]);
    expect(productForOption(product, undefined)).toBe(product);
  });
  it('gives older apps the type price for a size of the same weight and hides our extra', () => {
    const row = applyCustomerPrices(anjal) as unknown as { product_variants: object[]; product_options: { customer_prices: object }[] };
    expect(row.product_variants).toHaveLength(2);
    expect(row.product_options[0]!.customer_prices).toEqual({ [kilo]: { price: 920, original_price: null } });
    expect(JSON.stringify(row)).not.toMatch(/platform_markup|option_id/);
  });
  it('keeps types on sale when the plain product is sold out, and the reverse', () => {
    const out = (own: boolean) => app({ ...anjal, product_variants: anjal.product_variants.map((v) => !!v.option_id === own ? { ...v, stock_quantity: 0 } : v) });
    const typesOnly = out(false);
    expect([typesOnly.isAvailable, typesOnly.mainSoldOut, flavourChoices(typesOnly)[0]!.isAvailable, initialFlavourChoice(typesOnly)]).toEqual([true, true, false, steaks]);
    const plainOnly = out(true);
    expect([plainOnly.isAvailable, plainOnly.options![0]!.isAvailable, initialFlavourChoice(plainOnly)]).toEqual([true, false, MAIN_PRODUCT_CHOICE]);
  });
  it("leaves types' sizes out of the store's own list", () => {
    expect(withoutMarkup(anjal).product_variants.map((v) => v.id)).toEqual([half, kilo]);
  });
});
