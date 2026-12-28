// Which order to collect a multi-store trip in: the order with the shortest
// whole ride — rider → store → store → … → customer. Used by the order alert
// (what it recommends before accepting) and the trip screen (what it walks
// the rider through), so both always agree. pickupRoute.selfcheck.ts.
//
// A trip has a handful of stores at most, so every order is tried (6 stores
// = 720 orders, instant). Beyond MAX_EXACT it falls back to nearest-next.
// Distances are straight lines (no routing API), so this is a sound
// recommendation, not a road-exact optimum.
//
// Unknown pieces never break it: a store without coordinates can't be
// chained from (its legs count as unknown = 0, so it neither attracts nor
// repels), and with no rider distance the first leg is free — the order then
// just minimises store → … → customer, ending near the drop.

import { distanceKm } from './geo';

export interface LatLng {
  latitude: number;
  longitude: number;
}

export interface RouteStop {
  // Where the store is; null when it has no pin on file.
  coords: LatLng | null;
  // Rider → this store, when known (the dispatch offer's own distance, or
  // from the rider's GPS fix).
  fromRiderKm: number | null;
  // Meat or fish: collected after every other store.
  last?: boolean;
}

const MAX_EXACT = 6;

const hasPin = (c: LatLng | null): c is LatLng => !!c && !(c.latitude === 0 && c.longitude === 0);

function leg(a: LatLng | null, b: LatLng | null): number {
  return hasPin(a) && hasPin(b) ? distanceKm(a, b) : 0;
}

// Total ride for one visiting order.
export function routeKm(stops: readonly RouteStop[], customer: LatLng | null): number {
  if (!stops.length) return 0;
  let km = stops[0]!.fromRiderKm ?? 0;
  for (let i = 1; i < stops.length; i++) km += leg(stops[i - 1]!.coords, stops[i]!.coords);
  return km + leg(stops[stops.length - 1]!.coords, customer);
}

function permutations<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) return [[...items]];
  return items.flatMap((item, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest]));
}

// No "last" store may come before one that is not.
const lastStopsLast = (stops: readonly RouteStop[]) => stops.every((s, i) => !s.last || stops.slice(i + 1).every((later) => later.last));

function nearestNext<T>(items: readonly T[], stop: (t: T) => RouteStop): T[] {
  const remaining = [...items];
  const ordered: T[] = [];
  let at: LatLng | null = null;
  while (remaining.length) {
    const cost = (t: T) => (at ? leg(at, stop(t).coords) : (stop(t).fromRiderKm ?? 0));
    let best = 0;
    for (let i = 1; i < remaining.length; i++) if (cost(remaining[i]!) < cost(remaining[best]!)) best = i;
    const next = remaining.splice(best, 1)[0]!;
    ordered.push(next);
    at = hasPin(stop(next).coords) ? stop(next).coords : at;
  }
  return ordered;
}

// Stores in the recommended pickup order. Ties keep the input order, so the
// result is stable across re-renders.
export function bestPickupOrder<T>(items: readonly T[], stop: (t: T) => RouteStop, customer: LatLng | null): T[] {
  if (items.length <= 1) return [...items];
  const first = items.filter((t) => !stop(t).last);
  const last = items.filter((t) => stop(t).last);
  if (items.length > MAX_EXACT) return [...nearestNext(first, stop), ...nearestNext(last, stop)];
  let best: T[] = [...first, ...last];
  let bestKm = routeKm(best.map(stop), customer);
  for (const order of permutations(items)) {
    if (!lastStopsLast(order.map(stop))) continue;
    const km = routeKm(order.map(stop), customer);
    if (km < bestKm - 1e-9) {
      best = order;
      bestKm = km;
    }
  }
  return best;
}
