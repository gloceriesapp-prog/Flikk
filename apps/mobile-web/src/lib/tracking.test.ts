import assert from "node:assert/strict";
import { test } from "node:test";
import { canCancel, delayedLeg, mergeLive, overallStatus, type Leg } from "./tracking.ts";

const leg = (id: string, status: Leg["status"], extra: Partial<Leg> = {}): Leg => ({ id, status, ...extra });

test("a trip shows its slowest shop; all cancelled is cancelled", () => {
  assert.equal(overallStatus([leg("a", "out_for_delivery"), leg("b", "packed")]), "packed");
  assert.equal(overallStatus([leg("a", "cancelled"), leg("b", "delivered")]), "delivered");
  assert.equal(overallStatus([leg("a", "cancelled"), leg("b", "cancelled")]), "cancelled");
  assert.equal(overallStatus([leg("a", "failed")]), "failed");
});

test("cancel only before pickup, for every shop still going", () => {
  assert.equal(canCancel([leg("a", "placed")]), true);
  assert.equal(canCancel([leg("a", "packed"), leg("b", "cancelled")]), true);
  assert.equal(canCancel([leg("a", "packed"), leg("b", "out_for_delivery")]), false);
  assert.equal(canCancel([leg("a", "cancelled")]), false);
  assert.equal(canCancel([leg("a", "delivered")]), false);
});

test("late prompt only for a flagged shop not yet picked up", () => {
  assert.equal(delayedLeg([leg("a", "packed", { sla_prompted_at: "t" })])?.id, "a");
  assert.equal(delayedLeg([leg("a", "packed")]), null);
  assert.equal(delayedLeg([leg("a", "out_for_delivery", { sla_prompted_at: "t" })]), null);
});

test("live rows update status but keep items", () => {
  const merged = mergeLive([leg("a", "placed", { order_items: [{ quantity: 1 }] })], [{ id: "a", status: "packed" }]);
  assert.equal(merged[0].status, "packed");
  assert.equal(merged[0].order_items?.length, 1);
});
