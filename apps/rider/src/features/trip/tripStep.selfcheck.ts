import assert from 'node:assert/strict';
import type { RiderOrder } from '../../data/mockOrders';
import { orderTripLegs, otherStoresPacking, tripLegs, tripStep } from './tripStep';

const customerCoords = { latitude: 13.4, longitude: 74.75 };
const leg = (id: string, status: RiderOrder['status'], lat: number, distanceKm: number, tripId?: string) =>
  ({ id, status, tripId, distanceKm, customerCoords, storeCoords: { latitude: lat, longitude: 74.75 } }) as RiderOrder;

// Pickup order = shortest whole ride to the customer (13.40). Rider at 13.29:
// nearest-next would grab B, C, then ride back down to A and all the way up
// again; the whole-ride order collects A first and picks up B and C on the
// way to the customer.
const a = leg('A', 'assigned', 13.2, 3, 't');
const b = leg('B', 'assigned', 13.3, 1, 't');
const c = leg('C', 'assigned', 13.31, 2, 't');
assert.deepEqual(orderTripLegs([b, c, a], { latitude: 13.29, longitude: 74.75 }).map((o) => o.id), ['A', 'B', 'C']);
// Rider standing at A: start there and work up towards the customer.
assert.deepEqual(orderTripLegs([c, b, a], { latitude: 13.2, longitude: 74.75 }).map((o) => o.id), ['A', 'B', 'C']);
// No rider position yet (or {0,0}): first leg free, so the order ends nearest the drop.
assert.deepEqual(orderTripLegs([c, a, b], null).map((o) => o.id), ['A', 'B', 'C']);
assert.deepEqual(orderTripLegs([c, a, b], { latitude: 0, longitude: 0 }).map((o) => o.id), ['A', 'B', 'C']);

// Trip membership.
const solo = leg('S', 'assigned', 13.2, 1);
assert.deepEqual(tripLegs([a, b, solo], 'A').map((o) => o.id), ['A', 'B']);
assert.deepEqual(tripLegs([a, b, solo], 'S').map((o) => o.id), ['S']);
assert.deepEqual(tripLegs([a], 'gone'), []);

// Steps walk the stores one at a time, then the shared drop.
const none = new Set<string>();
let s = tripStep([b, c], none);
assert.equal(s.kind, 'to_store');
assert.ok(s.kind === 'to_store' && s.leg.id === 'B' && s.stop === 1 && s.stops === 2);
s = tripStep([b, c], new Set(['B']));
assert.ok(s.kind === 'at_store' && s.leg.id === 'B');
const bPicked = { ...b, status: 'picked_up' as const };
s = tripStep([bPicked, c], new Set(['B']));
assert.ok(s.kind === 'to_store' && s.leg.id === 'C' && s.stop === 2, 'second store, not the drop');
const cPicked = { ...c, status: 'picked_up' as const };
s = tripStep([bPicked, cPicked], new Set(['B', 'C']));
assert.ok(s.kind === 'to_customer' && s.lead.id === 'B');
s = tripStep([{ ...bPicked, status: 'arrived_at_customer' }, { ...cPicked, status: 'arrived_at_customer' }], none);
assert.equal(s.kind, 'at_customer');
assert.equal(tripStep([], none).kind, 'done');
assert.equal(tripStep([{ ...b, status: 'delivered' }], none).kind, 'done');
// A cancelled leg is skipped, not waited on.
s = tripStep([{ ...b, status: 'cancelled' }, c], none);
assert.ok(s.kind === 'to_store' && s.leg.id === 'C' && s.stop === 2);

// Pickup stays locked while another shop of the trip is packing.
const bPacking = { ...b, storeName: 'Shop B', packing: true };
const cReady = { ...c, storeName: 'Shop C', packing: false };
assert.deepEqual(otherStoresPacking([cReady, bPacking], 'C'), ['Shop B']);
assert.deepEqual(otherStoresPacking([cReady, bPacking], 'B'), [], 'its own packing has its own message');
assert.deepEqual(otherStoresPacking([cReady, { ...bPacking, status: 'cancelled' }], 'C'), [], 'a cancelled shop is not waited on');
assert.deepEqual(otherStoresPacking([cReady], 'C'), []);

console.log('tripStep selfcheck passed');
