import { describe, expect, it } from 'vitest';
import { DEFAULT_WELCOME_OFFER, validateWelcomeOffer } from '../../../packages/welcome-delivery/config.cjs';
import { applyWelcomeDelivery, welcomeAvailable } from './policy.js';
import { calculateCheckoutBill } from '../lib/checkoutQuote.js';
const config = { ...DEFAULT_WELCOME_OFFER, enabled: true };
const items = [{ product_id: 'product', store_id: 'shop', quantity: 1, variant_id: null, unit_price_at_order: 100, unit_at_order: '1 pc', variant_mrp_at_order: 110 }];
const settings = { flatDeliveryFee: 27, handlingFee: 6, freeDeliveryEnabled: false, freeDeliveryThreshold: 199, extraStopFee: 0 } as Parameters<typeof calculateCheckoutBill>[1];
const bill = calculateCheckoutBill(items, settings, 0);
const status = { status: 'eligible' as const, identityMode: 'phone' as const, feeScope: 'delivery_only' as const, remaining: 3, version: 1 };
describe('welcome pricing', () => {
  it('reprices handling after a welcome waiver without including it in the allowance', () => {
    const fees = { ...settings, handlingFee: 6.7, freeDeliveryHandlingFee: 9, originalHandlingFee: 8 };
    const priced = calculateCheckoutBill(items, fees, 5, 2, 10);
    const result = applyWelcomeDelivery(priced, config, status, 2, fees);
    expect(result.bill).toMatchObject({ deliveryFee: 0, handlingFee: 9, total: 114, discountAmount: 5, tipAmount: 10 });
    expect(result.bill.originalHandlingFee).toBeUndefined();
    expect(result.reservation).toMatchObject({ waived: 27, waivedDelivery: 27, waivedHandling: 0 });
    expect(applyWelcomeDelivery(priced, config, { ...status, status: 'exhausted' }, 2, fees).bill).toMatchObject({ handlingFee: 6.7, total: 138.7 });
    const discounted = calculateCheckoutBill(items, fees, 1000, 2, 10);
    expect(applyWelcomeDelivery(discounted, config, status, 2, fees).bill.total).toBe(10);
  });
  it('waives delivery only, preserving handling, tips, coupon and MRP', () => {
    const priced = calculateCheckoutBill(items, { ...settings, originalDeliveryFee: 99, originalHandlingFee: 10 }, 5, 2, 10);
    const result = applyWelcomeDelivery(priced, config, status, 2);
    expect(result.bill).toMatchObject({ deliveryFee: 0, baseDeliveryFee: 0, additionalShopFee: 0, handlingFee: 6, originalBaseDeliveryFee: 27, originalHandlingFee: undefined, originalItemTotal: 110, discountAmount: 5, tipAmount: 10, total: 111 });
    expect(result.reservation).toMatchObject({ waived: 27, waivedDelivery: 27, waivedHandling: 0, version: 1, identityMode: 'phone' });
    expect(priced.deliveryFee).toBe(27);
    expect(result.bill.handlingFeeShowFree).toBe(priced.handlingFeeShowFree);
  });
  it.each(['inactive','exhausted','expired','verification_required','unavailable'] as const)('does not waive with %s status', state => {
    expect(applyWelcomeDelivery(bill, config, { ...status, status: state }, 2)).toEqual({ bill, reservation: undefined });
  });
  it('does not spend a delivery reward when delivery is already free', () => {
    const free = calculateCheckoutBill(items, { ...settings, freeDeliveryEnabled: true, freeDeliveryThreshold: 50 }, 0);
    expect(applyWelcomeDelivery(free, config, status, 2)).toEqual({ bill: free, reservation: undefined });
    expect(applyWelcomeDelivery({ ...free, handlingFee: 0 }, config, status, 2).reservation).toBeUndefined();
  });
  it.each([null, 12.1])('does not waive an ineligible distance %s', distance => {
    expect(applyWelcomeDelivery(bill, config, status, distance).reservation).toBeUndefined();
  });
  it('checks cart minimum, campaign dates, version and remaining amount', () => {
    for (const modified of [{ ...config, minCartValue: 101 },{ ...config, enabled: false },{ ...config, version: 2 },{ ...config, startsAt: '2099-01-01T00:00:00Z' },{ ...config, endsAt: '2000-01-01T00:00:00Z' }]) {
      expect(applyWelcomeDelivery(bill, modified, status, 2).reservation).toBeUndefined();
    }
    expect(applyWelcomeDelivery(bill, config, { ...status, remaining: 0 }, 2).reservation).toBeUndefined();
    expect(applyWelcomeDelivery(bill, config, { ...status, identityMode: undefined }, 2).reservation).toBeUndefined();
  });
  it('allocates one waiver for a multi-shop checkout', () => {
    const multi = calculateCheckoutBill([...items, { ...items[0], store_id: 'second' }], { ...settings, extraStopFee: 15 }, 0);
    expect(applyWelcomeDelivery(multi, config, status, 2).reservation?.waived).toBe(42);
    expect(applyWelcomeDelivery(multi, config, status, 2).bill.total).toBe(206);
  });
  it.each([[0,0,3],[2,0,1],[1,1,1],[2,1,0],[5,0,0]])('uses the phone balance including pending reservations', (used,reserved,expected) => {
    expect(welcomeAvailable(3,used,reserved)).toBe(expected);
  });
});
describe('shared Admin validation', () => {
  it('accepts precise paise budgets and checks remaining budget before quoting free', () => {
    expect(validateWelcomeOffer({ budget: 0.29 }).budget).toBe(0.29);
    expect(applyWelcomeDelivery(bill, config, { ...status, budgetRemaining: 26.99 }, 2).reservation).toBeUndefined();
  });
  it('starts disabled without changing fee settings', () => { expect(validateWelcomeOffer({})).toEqual(DEFAULT_WELCOME_OFFER); });
  it.each([{ limit: 4 },{ limit: 0 },{ enabled: 'true' },{ budget: -1 },{ minCartValue: -1 },{ maxDistanceKm: 0 },{ failedDeliveryPolicy: 'ignore' },{ startsAt: 'yesterday' },{ startsAt: '2030-01-02T00:00:00Z', endsAt: '2030-01-01T00:00:00Z' },{ deviceRestriction: false },{ feeScope: 'delivery_and_handling' },{ validityDays: 1.5 }])('rejects unsafe configuration %s', value => {
    expect(() => validateWelcomeOffer(value)).toThrow();
  });
});
