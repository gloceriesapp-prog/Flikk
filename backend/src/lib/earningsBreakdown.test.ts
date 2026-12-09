import { describe, expect, it } from 'vitest';
import { extraStopCount, riderDeliveryPayout } from './earningsBreakdown.js';

const unset = { riderBasePayout: 0, riderExtraStopPayout: 0, extraStopFee: 15 };
const set = { riderBasePayout: 30, riderExtraStopPayout: 12, extraStopFee: 15 };

describe('riderDeliveryPayout (mirror of rider_delivery_payout, migration 108)', () => {
  it('pays exactly the delivery fee while no minimum payout is set', () => {
    expect(riderDeliveryPayout(25, 0, unset)).toEqual({ amount: 25, base: 25, extraStop: 0 });
    // A 3-shop trip charged 25 + 2 x 15: the surcharge is the extra-stop share.
    expect(riderDeliveryPayout(55, 2, unset)).toEqual({ amount: 55, base: 25, extraStop: 30 });
  });
  it('never reports a negative base for a free-delivery trip in the old mode', () => {
    expect(riderDeliveryPayout(0, 2, unset)).toEqual({ amount: 0, base: 0, extraStop: 0 });
  });
  it('pays the set amount on a free-delivery order', () => {
    expect(riderDeliveryPayout(0, 0, set)).toEqual({ amount: 30, base: 30, extraStop: 0 });
  });
  it('pays exactly the set amount and leaves the rest of the fee to the platform', () => {
    // ₹30 fee, ₹25 rider pay: the rider gets 25, the platform keeps 5.
    expect(riderDeliveryPayout(30, 0, { ...unset, riderBasePayout: 25 })).toEqual({ amount: 25, base: 25, extraStop: 0 });
    expect(riderDeliveryPayout(42.5, 0, set)).toEqual({ amount: 30, base: 30, extraStop: 0 });
  });
  it('adds the extra-shop payout per extra shop', () => {
    expect(riderDeliveryPayout(0, 2, set)).toEqual({ amount: 54, base: 30, extraStop: 24 });
    expect(riderDeliveryPayout(40, 1, set)).toEqual({ amount: 42, base: 30, extraStop: 12 });
  });
  it('does not pay the customer extra-shop fee on top of the extra-shop payout', () => {
    expect(riderDeliveryPayout(41, 1, set)).toEqual({ amount: 42, base: 30, extraStop: 12 });
    expect(riderDeliveryPayout(60, 1, set)).toEqual({ amount: 42, base: 30, extraStop: 12 });
  });
  it('passes the customer extra-shop fee to the rider when no extra-shop payout is set', () => {
    // ₹30 + one extra shop at ₹15, rider pay ₹25: rider gets 25 + 15.
    expect(riderDeliveryPayout(45, 1, { ...unset, riderBasePayout: 25 })).toEqual({ amount: 40, base: 25, extraStop: 15 });
  });
  it('treats a configured extra-stop fee of 0 as no surcharge share', () => {
    expect(riderDeliveryPayout(25, 2, { ...unset, extraStopFee: 0 })).toEqual({ amount: 25, base: 25, extraStop: 0 });
  });
  it('ignores malformed input', () => {
    expect(riderDeliveryPayout(Number.NaN, -3, set)).toEqual({ amount: 30, base: 30, extraStop: 0 });
  });
});

describe('extraStopCount', () => {
  it('counts distinct shops on live legs beyond the first', () => {
    expect(extraStopCount([{ store_id: 'a', status: 'packed' }])).toBe(0);
    expect(extraStopCount([{ store_id: 'a', status: 'packed' }, { store_id: 'b', status: 'placed' }, { store_id: 'c', status: 'cancelled' }])).toBe(1);
    expect(extraStopCount([])).toBe(0);
  });
});

describe('riderDeliveryPayout per km (migration 20261115090000)', () => {
  const perKm = { riderBasePayout: 10, riderExtraStopPayout: 12, extraStopFee: 15, riderPerKmPayout: 6 };
  it('pays base + rate x each full road km, ignoring the fee the customer paid', () => {
    expect(riderDeliveryPayout(0, 0, perKm, 4.3)).toEqual({ amount: 34, base: 34, extraStop: 0 });
    expect(riderDeliveryPayout(32, 0, perKm, 4.9)).toEqual({ amount: 34, base: 34, extraStop: 0 });
  });
  it('adds the extra-shop payout per extra shop', () => {
    expect(riderDeliveryPayout(40, 2, perKm, 2)).toEqual({ amount: 46, base: 22, extraStop: 24 });
  });
  it('pays only the base when the distance is unknown', () => {
    expect(riderDeliveryPayout(40, 0, perKm, null)).toEqual({ amount: 10, base: 10, extraStop: 0 });
  });
  it('works with no base pay', () => {
    expect(riderDeliveryPayout(0, 0, { ...perKm, riderBasePayout: 0 }, 2.5)).toEqual({ amount: 12, base: 12, extraStop: 0 });
  });
});

describe('riderDeliveryPayout capped by distance (migration 20261204140000)', () => {
  // The product rule: ₹23, +₹1 per full road km, never above ₹26.
  const rule = { riderBasePayout: 23, riderExtraStopPayout: 0, extraStopFee: 15, riderPerKmPayout: 1, riderMaxPayout: 26 };
  it('steps up one rupee per full km and stops at the cap', () => {
    const pay = (km: number | null) => riderDeliveryPayout(28, 0, rule, km).amount;
    expect([pay(null), pay(0), pay(0.9), pay(1), pay(1.99), pay(2.5), pay(3), pay(3.4), pay(9.8), pay(40)]).toEqual([23, 23, 23, 24, 24, 25, 26, 26, 26, 26]);
  });
  it('keeps extra-shop pay on top of the cap', () => {
    expect(riderDeliveryPayout(43, 1, { ...rule, riderExtraStopPayout: 5 }, 8)).toEqual({ amount: 31, base: 26, extraStop: 5 });
  });
  it('no cap (0) is today\'s rule', () => {
    expect(riderDeliveryPayout(28, 0, { ...rule, riderMaxPayout: 0 }, 9)).toEqual({ amount: 32, base: 32, extraStop: 0 });
  });
  it('also caps a flat base pay', () => {
    expect(riderDeliveryPayout(28, 0, { riderBasePayout: 30, riderExtraStopPayout: 0, riderMaxPayout: 26 }, 5).amount).toBe(26);
  });
});
