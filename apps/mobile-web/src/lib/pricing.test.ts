import { test } from "node:test";
import assert from "node:assert/strict";
import { computeBill, discountPercent, formatRupees, type DeliveryRules } from "./pricing.ts";

// Live settings on 2026-12-22: no delivery fee, handling ₹6.70 (was ₹12.50), ₹2.70 when delivery is free.
const live: DeliveryRules = {
  flatDeliveryFee: 0,
  freeDeliveryEnabled: false,
  freeDeliveryThreshold: 499,
  handlingFee: 6.7,
  freeDeliveryHandlingFee: 2.7,
  originalHandlingFee: 12.5,
};
const offer: DeliveryRules = { ...live, flatDeliveryFee: 25, freeDeliveryEnabled: true, freeDeliveryThreshold: 199 };

test("empty cart costs nothing", () => {
  const bill = computeBill([], offer);
  assert.equal(bill.toPay, 0);
  assert.equal(bill.handlingFee, 0);
  assert.equal(bill.handlingFeeStrike, null);
});

test("zero delivery fee uses the free-delivery handling fee", () => {
  const bill = computeBill([{ price: 28, mrp: 30, quantity: 3 }], live);
  assert.equal(bill.deliveryFee, 0);
  assert.equal(bill.handlingFee, 2.7);
  assert.equal(bill.handlingFeeStrike, 12.5);
  assert.equal(bill.toPay, 86.7);
  assert.equal(bill.amountToFreeDelivery, null);
});

test("below threshold pays delivery and full handling", () => {
  const bill = computeBill([{ price: 99.5, mrp: 120, quantity: 1 }], offer);
  assert.equal(bill.deliveryFee, 25);
  assert.equal(bill.handlingFee, 6.7);
  assert.equal(bill.toPay, 131.2);
  assert.equal(bill.amountToFreeDelivery, 99.5);
});

test("threshold unlocks free delivery and counts it as savings", () => {
  const bill = computeBill([{ price: 199, mrp: 199, quantity: 1 }], offer);
  assert.equal(bill.deliveryFee, 0);
  assert.equal(bill.handlingFee, 2.7);
  assert.equal(bill.totalSavings, 25);
  assert.equal(bill.freeDeliveryProgress, 1);
});

test("decimal prices sum without float drift", () => {
  assert.equal(computeBill([{ price: 0.1, mrp: 0.1, quantity: 3 }], live).itemTotal, 0.3);
});

test("discount percent floors; rupees format keeps paise only when needed", () => {
  assert.equal(discountPercent(44, 53), 16);
  assert.equal(discountPercent(60, 50), 0);
  assert.equal(formatRupees(117), "₹117");
  assert.equal(formatRupees(6.7), "₹6.70");
});
