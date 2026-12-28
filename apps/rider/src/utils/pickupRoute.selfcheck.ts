import assert from 'node:assert/strict';
import { bestPickupOrder, routeKm, type LatLng, type RouteStop } from './pickupRoute';

// A line of points along one longitude, ~1.1 km per 0.01° of latitude.
const at = (lat: number): LatLng => ({ latitude: lat, longitude: 74.75 });
type S = { id: string } & RouteStop;
const s = (id: string, lat: number | null, fromRiderKm: number | null): S => ({ id, coords: lat == null ? null : at(lat), fromRiderKm });
const ids = (list: S[]) => list.map((x) => x.id);
const self = (x: S) => x;

// Rider at 13.20, customer at 13.30. A (13.22) is nearest the rider, B (13.26)
// on the way: A → B → customer, no back-tracking.
const a = s('A', 13.22, 2.2);
const b = s('B', 13.26, 6.6);
assert.deepEqual(ids(bestPickupOrder([b, a], self, at(13.3))), ['A', 'B']);

// Nearest-next would go to N first (1.1 km) and then double back past the
// rider to F and on to the customer. Whole-ride: start at F (behind the
// rider, away from the customer), then N on the way to the drop.
const n = s('N', 13.21, 1.1);
const f = s('F', 13.17, 3.3);
assert.deepEqual(ids(bestPickupOrder([n, f], self, at(13.3))), ['F', 'N']);
assert.ok(routeKm([f, n], at(13.3)) < routeKm([n, f], at(13.3)));

// No rider distance: the first leg is free, so the order ends nearest the drop.
assert.deepEqual(ids(bestPickupOrder([s('Near', 13.29, null), s('Far', 13.1, null)], self, at(13.3))), ['Far', 'Near']);

// A store with no pin never breaks the order; ties keep the input order.
assert.equal(bestPickupOrder([s('X', null, 1), a, b], self, at(13.3)).length, 3);
assert.deepEqual(ids(bestPickupOrder([s('P', null, null), s('Q', null, null)], self, null)), ['P', 'Q']);

// One store, or none: returned as is.
assert.deepEqual(ids(bestPickupOrder([a], self, at(13.3))), ['A']);
assert.deepEqual(bestPickupOrder([], self, null), []);

// More than 6 stores: still a full, unique order (nearest-next fallback).
const many = Array.from({ length: 8 }, (_, i) => s(`M${i}`, 13.2 + i * 0.01, 1 + i));
const out = bestPickupOrder([...many].reverse(), self, at(13.3));
assert.equal(new Set(ids(out)).size, 8);
assert.equal(out[0]!.id, 'M0');

// Meat or fish is collected last even when it is the nearer shop.
const meat = { ...a, id: 'meat', last: true };
assert.deepEqual(ids(bestPickupOrder([meat, b], self, at(13.3))), ['B', 'meat']);

console.log('pickupRoute selfcheck passed');
