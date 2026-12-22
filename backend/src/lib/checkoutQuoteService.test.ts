import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_WELCOME_OFFER } from '../../../packages/welcome-delivery/config.cjs';
const mocks = vi.hoisted(() => ({ load: vi.fn(), settings: vi.fn(), promo: vi.fn(), eligibility: vi.fn(), pricing: vi.fn(), controls: vi.fn(), slots: vi.fn(), catalog: vi.fn(), stores: vi.fn(), rpc: vi.fn() }));
vi.mock('../config/env.js', () => ({ env: { supabaseServiceRoleKey: 'test-secret' } }));
vi.mock('./checkoutEligibilityService.js', () => ({ requireCheckoutEligibilitySnapshot: mocks.eligibility, loadCheckoutPricingSnapshot: mocks.pricing }));
vi.mock('./checkoutCatalog.js', () => ({ loadCheckoutItems: mocks.load, loadCheckoutDisplayItems: (input: unknown, products: unknown) => mocks.load(input, undefined, products), readCheckoutCatalog: mocks.catalog }));
vi.mock('../db/supabase.js', () => ({ supabase: { rpc: mocks.rpc, from: () => ({ select: () => ({ in: mocks.stores }) }) } }));
vi.mock('./deliverySettings.js', () => ({ getDeliverySettings: mocks.settings }));
vi.mock('../routes/promos.js', () => ({ lookupPromoForCheckout: mocks.promo }));
vi.mock('./platformSettings.js', () => ({ getCheckoutControls: mocks.controls }));
vi.mock('./preorders.js', async (load) => ({ cartSchedule: (await load<typeof import('./preorders.js')>()).cartSchedule, activeSlots: mocks.slots, isMorningCart: (items: { morning_slot?: boolean }[]) => items.every((item) => item.morning_slot), activeMorningSlots: mocks.slots }));
import { confirmCheckoutQuote, createCheckoutQuote, createGuestEstimate } from './checkoutQuoteService.js';
const productId = '00000000-0000-4000-8000-000000000001';
const input = [{ product_id: productId, quantity: 2, expected_unit_price: 20 }];
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('WELCOME_DELIVERY_ENABLED', 'false');
  mocks.pricing.mockImplementation((...args: unknown[]) => mocks.eligibility(...args));
  mocks.eligibility.mockResolvedValue({ address: { id: 'address', zone_id: 'zone', latitude: 13, longitude: 74 }, products: [{ id: productId, price: 30 }] });
  mocks.load.mockResolvedValue([{ product_id: productId, quantity: 2, variant_id: null, store_id: 'shop',
    unit_price_at_order: 30, unit_at_order: '500 g', variant_mrp_at_order: 35 }]);
  mocks.settings.mockResolvedValue({ flatDeliveryFee: 20, handlingFee: 5, freeDeliveryEnabled: false, freeDeliveryThreshold: 100 });
  mocks.promo.mockResolvedValue({ promoCodeId: 'promo', discountAmount: 10 });
  mocks.controls.mockResolvedValue({ codEnabled: true, onlinePaymentsEnabled: true, minOrderValue: 0 });
});
afterEach(() => vi.unstubAllEnvs());
describe('phone-only welcome checkout', () => {
  beforeEach(() => {
    vi.stubEnv('WELCOME_DELIVERY_ENABLED', 'true');
    mocks.settings.mockResolvedValue({ flatDeliveryFee: 27, handlingFee: 6, freeDeliveryEnabled: false,
      freeDeliveryThreshold: 100, welcomeOffer: { ...DEFAULT_WELCOME_OFFER, enabled: true } });
    mocks.eligibility.mockResolvedValue({ address: { id: 'address', zone_id: 'zone', latitude: 13, longitude: 74 }, products: [{ id: productId, price: 30 }], deliveryDistanceKm: 2 });
    mocks.rpc.mockResolvedValue({ data: { status: 'eligible', remaining: 3, version: 1, identityMode: 'phone', feeScope: 'delivery_only' }, error: null });
  });
  it('quotes and confirms a delivery-only waiver without any device session', async () => {
    const quote = await createCheckoutQuote(input, 'customer', 'SAVE', 'address', 10);
    expect(quote.bill).toMatchObject({ deliveryFee: 0, handlingFee: 6, discountAmount: 10, tipAmount: 10, total: 66 });
    expect(quote.welcomeReservation).toMatchObject({ identityMode: 'phone', waived: 27, waivedDelivery: 27, waivedHandling: 0 });
    await expect(confirmCheckoutQuote(input, 'customer', quote.token, 'SAVE', undefined, 'address', 10)).resolves.toMatchObject({ bill: { total: 66, handlingFee: 6 } });
    expect(mocks.rpc).toHaveBeenCalledWith('welcome_delivery_status', { p_customer: 'customer', p_session: null });
  });
  it('charges configured delivery and handling from the fourth order and rejects a stale free quote', async () => {
    const free = await createCheckoutQuote(input, 'customer');
    mocks.rpc.mockResolvedValue({ data: { status: 'exhausted', remaining: 0, identityMode: 'phone', version: 1 }, error: null });
    await expect(confirmCheckoutQuote(input, 'customer', free.token)).rejects.toMatchObject({ code: 'QUOTE_CHANGED' });
    const paid = await createCheckoutQuote(input, 'customer');
    expect(paid.bill).toMatchObject({ deliveryFee: 27, handlingFee: 6, total: 93 });
    expect(paid.welcomeReservation).toBeUndefined();
  });
  it('keeps normal paid checkout available against a missing or older database', async () => {
    for (const response of [{ error: { code: 'PGRST202' } }, { data: { status: 'eligible', remaining: 3, version: 1 }, error: null }, { data: { status: 'eligible', remaining: 3, version: 1, identityMode: 'phone' }, error: null }]) {
      mocks.rpc.mockResolvedValue(response);
      expect((await createCheckoutQuote(input, 'customer')).bill).toMatchObject({ deliveryFee: 27, handlingFee: 6 });
    }
  });
});
describe('guest estimate', () => {
  it('prices the cart on the server for the pin, with no promo, tip or token', async () => {
    mocks.catalog.mockResolvedValue([{ id: productId, price: 30 }]);
    mocks.stores.mockResolvedValue({ data: [{ id: 'shop', lat: 13.2, lng: 74.7 }], error: null });
    const estimate = await createGuestEstimate(input, { latitude: 13.21, longitude: 74.71 });
    expect(mocks.load).toHaveBeenCalledWith([{ product_id: productId, variant_id: null, quantity: 2 }], undefined, [{ id: productId, price: 30 }]);
    expect(mocks.promo).not.toHaveBeenCalled();
    expect(estimate.bill.itemTotal).toBe(60);
    expect(estimate.bill.discountAmount).toBe(0);
    expect(estimate.bill.deliveryDistanceKm).not.toBeNull();
    expect(estimate).not.toHaveProperty('token');
  });
});
describe('morning slot', () => {
  it('lists morning slots only for a cart that can be booked into one', async () => {
    const slot = { id: 'slot', label: '7 – 9 AM', starts_minute: 420, ends_minute: 540 };
    mocks.slots.mockResolvedValue([slot]);
    // An ordinary cart gets tomorrow's scheduled slots, not morning slots.
    const ordinary = await createCheckoutQuote(input, 'customer');
    expect(ordinary.morningSlots).toEqual([]);
    expect(ordinary.schedule).toMatchObject({ required: false, leadDays: 1, oneShop: true, slots: [slot] });
    expect(mocks.slots).toHaveBeenCalledWith('fish');
    expect(mocks.slots).not.toHaveBeenCalledWith();
    mocks.load.mockResolvedValue([{ product_id: productId, quantity: 2, variant_id: null, store_id: 'shop',
      unit_price_at_order: 30, unit_at_order: '500 g', variant_mrp_at_order: 35, morning_slot: true }]);
    expect((await createCheckoutQuote(input, 'customer')).morningSlots).toEqual([slot]);
  });
});
describe('quote and placement share the same server calculation', () => {
  it('returns changed catalogue prices for review without trusting the expected price', async () => {
    const quote = await createCheckoutQuote(input, 'customer', 'SAVE');
    expect(mocks.load).toHaveBeenCalledWith([{ product_id: productId, variant_id: null, quantity: 2 }], undefined, [{ id: productId, price: 30 }]);
    expect(quote.bill.total).toBe(75);
    expect(mocks.promo).toHaveBeenCalledWith('SAVE', 'customer', 60);
    await expect(confirmCheckoutQuote(input, 'customer', quote.token, 'SAVE')).resolves.toMatchObject({ bill: { total: 75 } });
  });
  it('stops placement when admin fees change after the displayed quote', async () => {
    const quote = await createCheckoutQuote(input, 'customer');
    mocks.settings.mockResolvedValue({ flatDeliveryFee: 25, handlingFee: 5, freeDeliveryEnabled: false, freeDeliveryThreshold: 100 });
    await expect(confirmCheckoutQuote(input, 'customer', quote.token)).rejects.toMatchObject({ code: 'QUOTE_CHANGED', status: 409 });
  });
  it('stops placement when a product price changes after confirmation', async () => {
    const quote = await createCheckoutQuote(input, 'customer');
    mocks.load.mockResolvedValue([{ product_id: productId, quantity: 2, variant_id: null, store_id: 'shop',
      unit_price_at_order: 31, unit_at_order: '500 g', variant_mrp_at_order: 35 }]);
    await expect(confirmCheckoutQuote(input, 'customer', quote.token)).rejects.toMatchObject({ code: 'QUOTE_CHANGED' });
  });
  it('does not issue a quote for unavailable packs or invalid promos', async () => {
    mocks.load.mockRejectedValueOnce(new Error('Pack unavailable'));
    await expect(createCheckoutQuote(input, 'customer')).rejects.toThrow('Pack unavailable');
    mocks.promo.mockRejectedValueOnce(new Error('Promo expired'));
    await expect(createCheckoutQuote(input, 'customer', 'EXPIRED')).rejects.toThrow('Promo expired');
  });
});

it('requires a new quote when the saved delivery pin changes', async () => {
  const quote = await createCheckoutQuote(input, 'customer', undefined, 'address');
  mocks.eligibility.mockResolvedValue({ address: { id: 'address', zone_id: 'zone', latitude: 14, longitude: 74 }, products: [{ id: productId, price: 30 }] });
  await expect(confirmCheckoutQuote(input, 'customer', quote.token, undefined, undefined, 'address')).rejects.toMatchObject({ code: 'QUOTE_CHANGED' });
});
it('keeps display pricing available when the shop is closed but blocks order confirmation', async () => {
  const pricing = { address: { id: 'address', zone_id: 'zone', latitude: 13, longitude: 74 }, products: [{ id: productId, price: 30 }] };
  mocks.pricing.mockResolvedValue(pricing);
  mocks.eligibility.mockRejectedValue(new Error('Shop closed'));
  const quote = await createCheckoutQuote(input, 'customer');
  expect(quote.bill.total).toBe(85);
  await expect(confirmCheckoutQuote(input, 'customer', quote.token)).rejects.toThrow('Shop closed');
});

describe('platform minimum order value', () => {
  it('reports the shortfall on the quote and refuses placement below it', async () => {
    mocks.controls.mockResolvedValue({ codEnabled: true, onlinePaymentsEnabled: true, minOrderValue: 99 });
    const quote = await createCheckoutQuote(input, 'customer');
    // Item subtotal is 60 (2 x 30), before delivery, handling and coupon.
    expect(quote.minimumOrder).toEqual({ value: 99, shortfall: 39 });
    await expect(confirmCheckoutQuote(input, 'customer', quote.token)).rejects.toMatchObject({ code: 'BELOW_MINIMUM_ORDER', status: 409 });
  });
  it('places an order that meets the minimum', async () => {
    mocks.controls.mockResolvedValue({ codEnabled: true, onlinePaymentsEnabled: true, minOrderValue: 60 });
    const quote = await createCheckoutQuote(input, 'customer');
    expect(quote.minimumOrder).toEqual({ value: 60, shortfall: 0 });
    await expect(confirmCheckoutQuote(input, 'customer', quote.token)).resolves.toMatchObject({ bill: { itemTotal: 60 } });
  });
});
