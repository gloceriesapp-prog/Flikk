// Rules every money calculation must keep, checked on random inputs. Amounts
// are whole paise turned into rupees, which is what the database stores.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { calcCommission, calcDiscount, calcItemTotal, calcNetPayout, calcOrderTotal, calculateCheckoutBill, cashToCollect, customerUnitPrice, fromPaise, refundProgress, riderDeliveryPayout, round2, sumRupees, toPaise, toPaiseStrict, waiveDeliveryFee } from '../../../packages/shared/money/index.js';

const RUNS = { numRuns: 2000 };
const paise = (max: number) => fc.integer({ min: 0, max });
const rupees = (max: number) => paise(max * 100).map((p) => p / 100);
const cart = fc.array(fc.record({ store: fc.constantFrom('a', 'b', 'c'), price: paise(1_000_000), extraMrp: paise(100_000), quantity: fc.integer({ min: 1, max: 99 }) }), { minLength: 1, maxLength: 20 });
const settings = fc.record({
  freeDeliveryEnabled: fc.boolean(), freeDeliveryThreshold: rupees(5000), flatDeliveryFee: rupees(200), handlingFee: rupees(50),
  freeDeliveryHandlingFee: fc.option(rupees(50)), extraStopFee: rupees(50),
  deliveryFeeTiers: fc.array(fc.record({ upToKm: fc.integer({ min: 1, max: 20 }), fee: rupees(200) }), { maxLength: 4 }),
});
const promo = fc.record({ discount_type: fc.constantFrom('flat' as const, 'percent' as const), discount_value: rupees(2000), max_discount_amount: fc.option(rupees(1000)) });
const lines = (rows: { store: string; price: number; extraMrp: number; quantity: number }[]) => rows.map((r) => ({
  store_id: r.store, quantity: r.quantity, unit_price_at_order: r.price / 100, variant_mrp_at_order: (r.price + r.extraMrp) / 100 }));

describe('rupees and paise', () => {
  it('round-trips every whole paise amount', () => {
    fc.assert(fc.property(paise(1_000_000_000), (p) => {
      expect(toPaise(fromPaise(p))).toBe(p);
      expect(toPaiseStrict(fromPaise(p))).toBe(p);
      expect(toPaiseStrict(fromPaise(p).toFixed(2))).toBe(p);
      expect(round2(fromPaise(p))).toBe(fromPaise(p));
    }), RUNS);
  });
  it('refuses anything that is not a real amount before it reaches the payment provider', () => {
    for (const bad of [-1, NaN, Infinity, 'abc', null, undefined, {}, Number.MAX_SAFE_INTEGER]) expect(() => toPaiseStrict(bad)).toThrow();
  });
});

describe('totals', () => {
  it('item total is exactly the sum of the lines in paise', () => {
    fc.assert(fc.property(cart, (rows) => {
      const expected = rows.reduce((sum, r) => sum + r.price * r.quantity, 0);
      expect(toPaise(calcItemTotal(rows.map((r) => ({ unitPrice: r.price / 100, quantity: r.quantity }))))).toBe(expected);
    }), RUNS);
  });
  it('an order total is never negative, however large the discount', () => {
    fc.assert(fc.property(rupees(10_000), rupees(200), rupees(100_000), rupees(50), (item, fee, discount, handling) =>
      calcOrderTotal(item, fee, discount, handling) >= 0), RUNS);
  });
  it('the bill adds up: items + delivery + handling - discount + tip, and is never negative', () => {
    fc.assert(fc.property(cart, settings, promo, fc.option(fc.double({ min: 0, max: 30, noNaN: true })), fc.integer({ min: 0, max: 500 }), (rows, s, rule, km, tip) => {
      const items = lines(rows);
      const itemTotal = calcItemTotal(items.map((i) => ({ unitPrice: i.unit_price_at_order, quantity: i.quantity })));
      const bill = calculateCheckoutBill(items, s, calcDiscount(itemTotal, rule), km, tip);
      for (const b of [bill, waiveDeliveryFee(bill, s)]) {
        expect(b.total).toBeGreaterThanOrEqual(0);
        expect(toPaise(b.total)).toBe(toPaise(b.itemTotal) + toPaise(b.deliveryFee) + toPaise(b.handlingFee) - toPaise(b.discountAmount) + toPaise(b.tipAmount));
        expect(toPaise(b.deliveryFee)).toBe(toPaise(b.baseDeliveryFee) + toPaise(b.additionalShopFee));
        expect(b.originalItemTotal).toBeGreaterThanOrEqual(b.itemTotal);
      }
      expect(waiveDeliveryFee(bill, s).deliveryFee).toBe(0);
    }), RUNS);
  });
});

describe('discounts and prices', () => {
  it('a discount is never above its cap, the item total or below zero', () => {
    fc.assert(fc.property(rupees(50_000), promo, (item, rule) => {
      const discount = calcDiscount(item, rule);
      expect(discount).toBeGreaterThanOrEqual(0);
      expect(discount).toBeLessThanOrEqual(item);
      if (rule.max_discount_amount != null) expect(discount).toBeLessThanOrEqual(rule.max_discount_amount);
      expect(fromPaise(toPaise(discount))).toBe(discount);
    }), RUNS);
  });
  it('a customer never pays below the store price, nor above MRP unless the store price already is', () => {
    fc.assert(fc.property(rupees(5000), rupees(500), fc.option(rupees(5000)), (store, markup, mrp) => {
      const price = customerUnitPrice(store, markup, mrp);
      expect(price).toBeGreaterThanOrEqual(store);
      if (mrp) expect(price).toBeLessThanOrEqual(Math.max(store, mrp));
    }), RUNS);
  });
});

describe('commission, rider pay, cash and refunds', () => {
  const commissionLines = fc.array(fc.record({ price: paise(500_000), quantity: fc.integer({ min: 1, max: 20 }), bps: fc.integer({ min: 0, max: 10_000 }) }), { minLength: 1, maxLength: 8 });
  it('commission stays within the cap and the sale, and commission + payout = sale', () => {
    fc.assert(fc.property(commissionLines, fc.option(rupees(500)), (rows, cap) => {
      const sale = fromPaise(rows.reduce((sum, r) => sum + r.price * r.quantity, 0));
      const commission = calcCommission(rows.map((r) => ({ unitPrice: r.price / 100, quantity: r.quantity, rate: r.bps / 10_000 })), cap);
      expect(commission).toBeGreaterThanOrEqual(0);
      expect(commission).toBeLessThanOrEqual(sale);
      if (cap != null) expect(commission).toBeLessThanOrEqual(cap);
      expect(toPaise(commission) + toPaise(calcNetPayout(sale, commission))).toBe(toPaise(sale));
    }), RUNS);
  });
  // Known difference 1 in docs/money-map.md. If this test fails, commission
  // rounding changed: that is a money decision for the owner.
  it('keeps the current half-paisa rounding of commission', () => {
    expect(calcCommission([{ unitPrice: 2.75, quantity: 1, rate: 0.06 }])).toBe(0.16); // exact 0.165
    expect(calcCommission([{ unitPrice: 14.5, quantity: 1, rate: 0.01 }])).toBe(0.14); // exact 0.145
  });
  it('rider pay is never negative and its parts add up', () => {
    fc.assert(fc.property(rupees(300), fc.integer({ min: 0, max: 5 }), rupees(100), rupees(50), rupees(20), rupees(300), fc.option(fc.double({ min: 0, max: 40, noNaN: true })), (fee, stops, base, extra, perKm, max, km) => {
      const pay = riderDeliveryPayout(fee, stops, { riderBasePayout: base, riderExtraStopPayout: extra, riderPerKmPayout: perKm, riderMaxPayout: max }, km);
      expect(Math.min(pay.base, pay.extraStop)).toBeGreaterThanOrEqual(0);
      expect(toPaise(pay.amount)).toBe(toPaise(pay.base) + toPaise(pay.extraStop));
      if (max > 0 && (perKm > 0 || base > 0)) expect(pay.base).toBeLessThanOrEqual(max);
    }), RUNS);
  });
  it('cash to collect is the total minus cancelled shops, never negative', () => {
    fc.assert(fc.property(fc.array(rupees(5000), { minLength: 1, maxLength: 5 }), fc.nat(5), (legs, cancelled) => {
      const gone = legs.slice(0, cancelled);
      expect(cashToCollect(sumRupees(legs), gone)).toBe(sumRupees(legs.slice(cancelled)));
      expect(cashToCollect(legs[0]!, [...legs, 1])).toBe(0);
    }), RUNS);
  });
  it('never refunds more than the target', () => {
    fc.assert(fc.property(fc.array(fc.record({ status: fc.constantFrom('failed', 'pending', 'completed'), amount: paise(100_000) }), { maxLength: 6 }), paise(500_000), (refunds, target) => {
      const { remaining } = refundProgress(refunds, target);
      const held = refunds.filter((r) => r.status !== 'failed').reduce((sum, r) => sum + r.amount, 0);
      expect(remaining).toBe(Math.max(0, target - held));
    }), RUNS);
  });
});
