import { describe, expect, it } from 'vitest';
import { DEFAULT_WELCOME_OFFER, validateWelcomeOffer, welcomeRewardTitle } from '../../../packages/welcome-delivery/config.cjs';
import { calculateCheckoutBill } from '../lib/checkoutQuote.js';
import { applyWelcomeOffer } from './policy.js';
import type { WelcomeStatus, WelcomeStep } from './service.js';

const settings = { flatDeliveryFee: 27, handlingFee: 6, freeDeliveryHandlingFee: 9, freeDeliveryEnabled: false, freeDeliveryThreshold: 199, extraStopFee: 0 } as Parameters<typeof calculateCheckoutBill>[1];
const billFor = (itemTotal: number, tip = 0, fees = settings) => calculateCheckoutBill(
  [{ product_id: 'p', store_id: 'shop', quantity: 1, variant_id: null, unit_price_at_order: itemTotal, unit_at_order: '1 pc', variant_mrp_at_order: itemTotal }], fees, 0, 2, tip);
// The starting offer has three steps; a gift is something Admin adds.
const slots = [...DEFAULT_WELCOME_OFFER.slots, { step: 4, type: 'gift' as const, amount: null, giftItem: 'Cloth bag', minCart: 299, validDays: 14 }];
const stepAt = (n: number, change: Partial<WelcomeStep> = {}): WelcomeStep => ({ ...slots[n - 1]!, state: 'current', unlockedAt: 'x', expiresAt: 'y', reserved: false, ...change });
const offerAt = (n: number, change: Partial<WelcomeStep> = {}, rest: Partial<WelcomeStatus> = {}): WelcomeStatus => {
  const current = stepAt(n, change);
  return { status: 'active', version: 7, steps: [current], current, ladderExpiresAt: 'z', showCompletion: false, budgetLeft: null, ...rest };
};
const noPromo = { promoCodeId: null, discountAmount: 0 };
const promo = (discountAmount: number) => ({ promoCodeId: 'promo', discountAmount });

describe('applying the current welcome step', () => {
  it('takes money off through the platform-funded discount, never the item total', () => {
    const result = applyWelcomeOffer(billFor(199, 10), noPromo, offerAt(1), settings);
    expect(result.bill).toMatchObject({ itemTotal: 199, discountAmount: 50, deliveryFee: 27, handlingFee: 6, tipAmount: 10, total: 192 });
    expect(result).toMatchObject({ promoCodeId: null, reservation: { step: 1, type: 'flat_off', value: 50, version: 7 }, welcome: { applied: 'welcome', saving: 50, shortfall: 0 } });
  });
  it('gives nothing below the minimum and says how much is missing', () => {
    const result = applyWelcomeOffer(billFor(198.99), noPromo, offerAt(1), settings);
    expect(result.reservation).toBeUndefined();
    expect(result.bill.discountAmount).toBe(0);
    expect(result.welcome).toMatchObject({ applied: null, shortfall: 0.01 });
  });
  it('waives the whole delivery fee and charges the free-delivery handling rate', () => {
    const result = applyWelcomeOffer(billFor(249), noPromo, offerAt(3), settings);
    expect(result.bill).toMatchObject({ deliveryFee: 0, originalBaseDeliveryFee: 27, handlingFee: 9, discountAmount: 0, total: 258 });
    expect(result.reservation).toMatchObject({ type: 'free_delivery', value: 27 });
  });
  it('still uses the free-delivery step when delivery was already free, at no cost', () => {
    const fees = { ...settings, freeDeliveryEnabled: true };
    const result = applyWelcomeOffer(billFor(249, 0, fees), noPromo, offerAt(3), fees);
    expect(result.reservation).toMatchObject({ step: 3, value: 0 });
  });
  it('adds a gift without touching the bill or telling the customer its cost', () => {
    const plain = billFor(299);
    const result = applyWelcomeOffer(plain, noPromo, offerAt(4, { amount: 12 }), settings);
    expect(result.bill).toEqual(plain);
    expect(result.reservation).toMatchObject({ type: 'gift', value: 12 });
    expect(result.welcome.current).toMatchObject({ giftItem: 'Cloth bag', amount: null });
  });
  it.each(['completed', 'expired', 'inactive', 'not_eligible', 'device_used'] as const)('gives nothing with status %s', status => {
    const result = applyWelcomeOffer(billFor(500), noPromo, offerAt(1, {}, { status }), settings);
    expect(result.reservation).toBeUndefined();
    expect(result.bill.total).toBe(533);
    expect(result.welcome).toMatchObject({ status, applied: null });
  });
  it('does not reuse a step that is already on an order', () => {
    expect(applyWelcomeOffer(billFor(500), noPromo, offerAt(1, { reserved: true }), settings).reservation).toBeUndefined();
  });
  it('stops when the campaign budget cannot cover the reward, and never sends the budget on', () => {
    expect(applyWelcomeOffer(billFor(500), noPromo, offerAt(1, {}, { budgetLeft: 49.99 }), settings).reservation).toBeUndefined();
    const last = applyWelcomeOffer(billFor(500), noPromo, offerAt(1, {}, { budgetLeft: 50 }), settings);
    expect(last.reservation).toBeDefined();
    expect(last.welcome).not.toHaveProperty('budgetLeft');
  });
});

describe('coupon or welcome offer, never both', () => {
  it('uses the welcome offer when it saves more', () => {
    const result = applyWelcomeOffer(billFor(300), promo(49.99), offerAt(1), settings);
    expect(result).toMatchObject({ promoCodeId: null, bill: { discountAmount: 50 }, welcome: { applied: 'welcome' } });
  });
  it.each([50, 60])('uses a coupon worth %s and keeps the step', amount => {
    const result = applyWelcomeOffer(billFor(300), promo(amount), offerAt(1), settings);
    expect(result).toMatchObject({ promoCodeId: 'promo', bill: { discountAmount: amount }, welcome: { applied: 'promo' } });
    expect(result.reservation).toBeUndefined();
  });
  it('compares free delivery by what the customer really saves after handling', () => {
    // Delivery -27, handling +3: worth 24.
    expect(applyWelcomeOffer(billFor(300), promo(23), offerAt(3), settings).welcome.applied).toBe('welcome');
    expect(applyWelcomeOffer(billFor(300), promo(25), offerAt(3), settings).welcome.applied).toBe('promo');
  });
  it('keeps the coupon when the cart is below the welcome minimum', () => {
    expect(applyWelcomeOffer(billFor(100), promo(10), offerAt(1), settings)).toMatchObject({ promoCodeId: 'promo', bill: { discountAmount: 10 }, welcome: { applied: 'promo', shortfall: 99 } });
  });
});

describe('shared settings validation', () => {
  const withStep = (change: object) => ({ slots: [{ ...slots[0], ...change }] });
  it('starts disabled with the three starting steps', () => {
    expect(validateWelcomeOffer({})).toEqual(DEFAULT_WELCOME_OFFER);
    expect(DEFAULT_WELCOME_OFFER.slots.map(welcomeRewardTitle)).toEqual(['₹50 off', '₹30 off', 'Free delivery']);
  });
  it('accepts one to six steps', () => {
    const many = (count: number) => ({ slots: Array.from({ length: count }, (_, i) => ({ ...slots[0], step: i + 1 })) });
    expect(validateWelcomeOffer(many(1)).slots).toHaveLength(1);
    expect(validateWelcomeOffer(many(6)).slots).toHaveLength(6);
    for (const count of [0, 7]) expect(() => validateWelcomeOffer(many(count))).toThrow('1 to 6');
  });
  it.each([
    withStep({ step: 2 }), withStep({ type: 'percent_off' }), withStep({ amount: 0 }), withStep({ amount: 200 }), withStep({ amount: null }), withStep({ amount: 10.001 }),
    withStep({ minCart: null }), withStep({ minCart: -1 }), withStep({ validDays: 0 }), withStep({ validDays: 1.5 }), withStep({ code: 'WELCOME' }), withStep({ giftItem: 'Bag' }),
    withStep({ type: 'free_delivery' }), withStep({ type: 'gift', amount: null, giftItem: ' ' }),
    { ladderValidDays: 0 }, { budget: -1 }, { enabled: 'true' }, { deviceRule: 1 }, { failedDeliveryPolicy: 'ignore' }, { startsAt: 'yesterday' },
    { startsAt: '2030-01-02T00:00:00Z', endsAt: '2030-01-01T00:00:00Z' }, { schema: 1 }, { limit: 3 }, { reset: true },
  ])('rejects %j', value => { expect(() => validateWelcomeOffer(value)).toThrow(); });
});
