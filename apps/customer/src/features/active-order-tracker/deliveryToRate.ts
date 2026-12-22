// Which just-delivered order the dock offers to rate, if any. Pure, so the
// whole lifecycle is checked in deliveryToRate.selfcheck.ts:
//
//   order in flight      -> ActiveOrderBar (this returns null)
//   order delivered      -> RateDeliveryBar for RATE_CARD_WINDOW_MS
//   window over / rated / closed with × -> nothing
//
// "Rated" is checked by the caller (a server read); this only decides the
// candidate. Trips are skipped: reviews are per order, a trip id is not one.

import type { PurchaseOrder } from '../../screens/purchase/data';

export const RATE_CARD_WINDOW_MS = 15 * 60_000;

const IN_FLIGHT = new Set<PurchaseOrder['status']>(['placed', 'packed', 'out_for_delivery']);

export function deliveryToRate(
  orders: readonly PurchaseOrder[],
  nowMs: number,
  dismissedIds: readonly string[],
): PurchaseOrder | null {
  if (orders.some(order => IN_FLIGHT.has(order.status))) return null;
  let best: PurchaseOrder | null = null;
  let bestAt = -Infinity;
  for (const order of orders) {
    if (order.status !== 'delivered' || order.isTrip || dismissedIds.includes(order.orderId)) continue;
    const deliveredAt = Date.parse(order.deliveredAtIso ?? '');
    const age = nowMs - deliveredAt;
    if (!Number.isFinite(age) || age < 0 || age >= RATE_CARD_WINDOW_MS) continue;
    if (deliveredAt > bestAt) { best = order; bestAt = deliveredAt; }
  }
  return best;
}
