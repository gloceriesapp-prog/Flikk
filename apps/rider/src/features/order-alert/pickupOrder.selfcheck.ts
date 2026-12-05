import assert from 'node:assert/strict';
import { orderPickupStops, tripStops } from './pickupOrder';

const drop = { latitude: 13.3, longitude: 74.75 };
const stop = (orderId: string, pickupKm: number, lat: number | null, tripId: string | null = 't1') => ({
  orderId, pickupKm, tripId, dropCoords: drop, storeCoords: lat == null ? null : { latitude: lat, longitude: 74.75 },
});

// Rider at 13.20 heading to a customer at 13.30: A is nearest, B is on the
// way, so A → B → customer even though the offers arrive the other way round.
const a = stop('A', 2.2, 13.22);
const b = stop('B', 6.6, 13.26);
assert.deepEqual(orderPickupStops([b, a]).map((s) => s.orderId), ['A', 'B']);

// Shortest whole ride, not nearest-next: F sits behind the rider, so take it
// first and pass N on the way to the customer.
const n = stop('N', 1.1, 13.21);
const f = stop('F', 3.3, 13.17);
assert.deepEqual(orderPickupStops([n, f]).map((s) => s.orderId), ['F', 'N']);

// Only the lead's own trip is included; a single-store order is just itself.
const other = stop('Z', 0.1, 13.2, 't2');
assert.deepEqual(tripStops(a, [a, b, other]).map((s) => s.orderId), ['A', 'B']);
const solo = stop('S', 2, 13.2, null);
assert.deepEqual(tripStops(solo, [solo, a, b]).map((s) => s.orderId), ['S']);
// Lead missing from the list (e.g. kept after a lost race) is still shown.
assert.deepEqual(tripStops(b, [a]).map((s) => s.orderId), ['A', 'B']);

console.log('pickupOrder selfcheck passed');
