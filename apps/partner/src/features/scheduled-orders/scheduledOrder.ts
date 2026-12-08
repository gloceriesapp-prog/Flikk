import type { PartnerOrder } from '../../screens/orders/data';

// Scheduled orders (a customer booked a delivery slot; backend migration
// 20261208140000). They can arrive while the shop is closed: the store sees
// them in the list, but Accept and the in-app ring only come once the shop
// is open. The server keeps them waiting until 30 minutes before the slot.

type Order = Pick<PartnerOrder, 'status' | 'scheduled' | 'acceptedAtTimestamp'>;

// A scheduled order the store hasn't accepted yet.
export function isWaitingScheduled(order: Order, acknowledged = false): boolean {
  return order.scheduled === true && order.status === 'placed' && order.acceptedAtTimestamp == null && !acknowledged;
}

// Whether the store can accept (and should be rung for) this order now.
// Quick orders only ever arrive while the shop is open.
export function canAcceptNow(order: Order, storeOpen: boolean): boolean {
  return order.scheduled !== true || storeOpen;
}

// Scheduled orders still to deal with (not packed or later), soonest slot first.
export function scheduledQueue<T extends Pick<PartnerOrder, 'status' | 'scheduled' | 'deliverFromTimestamp'>>(orders: T[]): T[] {
  return orders.filter((order) => order.scheduled === true && order.status === 'placed')
    .sort((a, b) => (a.deliverFromTimestamp ?? 0) - (b.deliverFromTimestamp ?? 0));
}
