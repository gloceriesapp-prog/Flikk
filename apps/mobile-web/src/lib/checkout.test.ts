import assert from "node:assert/strict";
import { test } from "node:test";
import { attemptKey, isAllowedAccountCall, isCouponError, placementFor, toCheckoutItems } from "./checkout.ts";

test("only customer checkout calls pass the account proxy", () => {
  assert.equal(isAllowedAccountCall("POST", "checkout/quote"), true);
  assert.equal(isAllowedAccountCall("POST", "payments/verify"), true);
  assert.equal(isAllowedAccountCall("GET", "addresses"), true);
  assert.equal(isAllowedAccountCall("DELETE", "addresses"), false);
  assert.equal(isAllowedAccountCall("POST", "payments/webhook"), false);
  assert.equal(isAllowedAccountCall("GET", "admin/orders"), false);
  assert.equal(isAllowedAccountCall("POST", "orders/../admin"), false);
});

test("tracking, cancel, address and setup calls are allowlisted by exact shape", () => {
  const id = "0b9c3a52-6a8e-4f7e-9d0e-1c2b3a4d5e6f";
  assert.equal(isAllowedAccountCall("GET", `orders/${id}`), true);
  assert.equal(isAllowedAccountCall("GET", `trips/${id}/live`), true);
  assert.equal(isAllowedAccountCall("PATCH", `orders/${id}/status`), true);
  assert.equal(isAllowedAccountCall("POST", `orders/${id}/cancel-delayed`), true);
  assert.equal(isAllowedAccountCall("POST", `trips/${id}/cancel`), true);
  assert.equal(isAllowedAccountCall("DELETE", `addresses/${id}`), true);
  assert.equal(isAllowedAccountCall("PATCH", `addresses/${id}/default`), true);
  assert.equal(isAllowedAccountCall("PATCH", "auth/customer-onboarding"), true);
  assert.equal(isAllowedAccountCall("GET", "orders/not-an-id"), false);
  assert.equal(isAllowedAccountCall("PATCH", `orders/${id}`), false);
  assert.equal(isAllowedAccountCall("DELETE", `orders/${id}`), false);
  assert.equal(isAllowedAccountCall("GET", `orders/${id}/../../admin`), false);
});

test("one shop is an order, several shops are a trip", () => {
  assert.deepEqual(placementFor(["s1", "s1"]), { kind: "order", storeId: "s1" });
  assert.deepEqual(placementFor(["s1", "s2"]), { kind: "trip" });
  assert.throws(() => placementFor([]));
});

test("cart lines map to API items with their options; attempt key ignores line order", () => {
  const plain = { variantId: null, optionId: null, cutSize: null, serving: null };
  const items = toCheckoutItems([
    { product: { id: "a" }, choice: { ...plain, variantId: "v1", cutSize: "small" }, price: 40, quantity: 2 },
    { product: { id: "b" }, choice: plain, price: 10, quantity: 1 },
  ]);
  assert.deepEqual(items[0], { product_id: "a", variant_id: "v1", expected_unit_price: 40, quantity: 2, cut_size: "small" });
  assert.deepEqual(items[1], { product_id: "b", variant_id: null, expected_unit_price: 10, quantity: 1 });
  assert.equal(attemptKey(items, "addr", "online"), attemptKey([...items].reverse(), "addr", "online"));
  assert.notEqual(attemptKey(items, "addr", "online"), attemptKey(items, "addr", "cod"));
  assert.notEqual(attemptKey(items, "addr", "online"), attemptKey(items, "addr", "online", "SAVE10"));
  const medium = toCheckoutItems([{ product: { id: "a" }, choice: { ...plain, variantId: "v1", cutSize: "medium" }, price: 40, quantity: 2 }]);
  assert.notEqual(attemptKey(medium, "addr", "cod"), attemptKey(items.slice(0, 1), "addr", "cod"));
});

test("coupon errors are recognised by code", () => {
  assert.equal(isCouponError("PROMO_EXPIRED"), true);
  assert.equal(isCouponError("INVALID_PROMO"), true);
  assert.equal(isCouponError("PRICE_CHANGED"), false);
});

test("attempt ids are v4 UUIDs even without crypto.randomUUID", async () => {
  const { newAttemptId } = await import("./checkout.ts");
  const original = crypto.randomUUID;
  Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
  try {
    const ids = new Set(Array.from({ length: 50 }, () => newAttemptId()));
    assert.equal(ids.size, 50);
    for (const id of ids) assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  } finally {
    Object.defineProperty(crypto, "randomUUID", { value: original, configurable: true });
  }
});
