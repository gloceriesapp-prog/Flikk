// Order in which to collect a multi-store trip on the order alert: the
// shortest whole ride, rider → stores → customer (utils/pickupRoute.ts — the
// trip screen walks the same order). The rider's distance to each store is
// the offer's own pickupKm; the customer end is the offer's drop pin.

import type { DispatchOffer } from '../../api/dispatch';
import { bestPickupOrder } from '../../utils/pickupRoute';

type Stop = Pick<DispatchOffer, 'orderId' | 'pickupKm' | 'storeCoords' | 'dropCoords' | 'hasMeat'>;

export function orderPickupStops<T extends Stop>(stops: readonly T[]): T[] {
  const customer = stops.find((s) => s.dropCoords)?.dropCoords ?? null;
  return bestPickupOrder(stops, (s) => ({ coords: s.storeCoords, fromRiderKm: s.pickupKm, last: s.hasMeat }), customer);
}

// Every open offer in the same trip as `lead` (just `lead` for a single-store
// order), in pickup order.
export function tripStops<T extends Stop & Pick<DispatchOffer, 'tripId'>>(lead: T, offers: readonly T[]): T[] {
  if (!lead.tripId) return [lead];
  const sameTrip = offers.filter((o) => o.tripId === lead.tripId);
  if (!sameTrip.some((o) => o.orderId === lead.orderId)) sameTrip.push(lead);
  return orderPickupStops(sameTrip);
}
