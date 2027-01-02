// Which step of a Porter-style trip the rider is on — pure, so the rules are
// checked without a device (tripStep.selfcheck.ts). The trip screen renders
// whatever this returns; it never decides the step itself.
//
//   to_store    — heading to the next store         slide: Arrived at store
//   at_store    — at that store (items shown)        slide: Picked up
//   to_customer — every store done, heading to drop  slide: Arrived at customer
//   at_customer — at the drop (cash shown for COD)   slide: Delivered
//   done        — nothing left in hand
//
// A trip is every active order sharing a tripId (one for a single-store
// order). Stores are visited one at a time in pickup order; the drop is one
// shared event for the whole trip. "Arrived at store" has no server status,
// so the screen passes the stores it has slid past as arrivedStoreIds.

import type { Coordinates, RiderOrder } from '../../data/mockOrders';
import { distanceKm } from '../../utils/geo';
import { bestPickupOrder } from '../../utils/pickupRoute';

export type TripStep =
  | { kind: 'to_store' | 'at_store'; leg: RiderOrder; stop: number; stops: number }
  | { kind: 'to_customer' | 'at_customer'; lead: RiderOrder }
  | { kind: 'done' };

export type ActiveTripStep = Exclude<TripStep, { kind: 'done' }>;
export type StoreStep = Extract<TripStep, { kind: 'to_store' | 'at_store' }>;

export const isStoreStep = (step: ActiveTripStep): step is StoreStep => step.kind === 'to_store' || step.kind === 'at_store';

// The order the step is about: the store's leg, or the trip's lead order at the drop.
export const stepOrder = (step: ActiveTripStep): RiderOrder => (isStoreStep(step) ? step.leg : step.lead);

// Pickup order: the shortest whole ride, rider → stores → customer
// (utils/pickupRoute.ts — the same order the order alert recommended). The
// rider's distance to each store comes from their first GPS fix; without one
// the first leg is free and the order just ends nearest the drop.
export function orderTripLegs(legs: readonly RiderOrder[], origin: Coordinates | null): RiderOrder[] {
  const from = origin && !(origin.latitude === 0 && origin.longitude === 0) ? origin : null;
  const customer = legs[0]?.customerCoords ?? null;
  return bestPickupOrder(
    legs,
    (o) => ({
      coords: o.storeCoords,
      last: o.hasMeat,
      fromRiderKm: from && !(o.storeCoords.latitude === 0 && o.storeCoords.longitude === 0) ? distanceKm(from, o.storeCoords) : null,
    }),
    customer,
  );
}

// Every active order in the same trip as orderId (just that order when it
// isn't part of a trip). Empty when it's no longer in hand.
export function tripLegs(activeOrders: readonly RiderOrder[], orderId: string): RiderOrder[] {
  const order = activeOrders.find((o) => o.id === orderId);
  if (!order) return [];
  return order.tripId ? activeOrders.filter((o) => o.tripId === order.tripId) : [order];
}

// Other shops of the trip still packing. The server refuses "Picked up" at any
// shop until every shop has packed (TRIP_NOT_READY, backend routes/orders.ts),
// so the slide stays locked and names them.
export function otherStoresPacking(legs: readonly RiderOrder[], currentId: string): string[] {
  return legs.filter((o) => o.id !== currentId && o.status === 'assigned' && o.packing).map((o) => o.storeName);
}

export function tripStep(orderedLegs: readonly RiderOrder[], arrivedStoreIds: ReadonlySet<string>): TripStep {
  const live = orderedLegs.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled');
  if (!live.length) return { kind: 'done' };

  const nextStore = live.findIndex((o) => o.status === 'assigned');
  if (nextStore >= 0) {
    const leg = live[nextStore]!;
    // Stop number counts every store in the trip, collected or not.
    const stop = orderedLegs.indexOf(leg) + 1;
    return { kind: arrivedStoreIds.has(leg.id) ? 'at_store' : 'to_store', leg, stop, stops: orderedLegs.length };
  }
  const lead = live[0]!;
  return { kind: live.some((o) => o.status === 'arrived_at_customer') ? 'at_customer' : 'to_customer', lead };
}
