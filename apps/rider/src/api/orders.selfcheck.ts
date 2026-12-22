// ponytail: one runnable self-check for toRiderOrder's non-trivial mapping —
// store address precedence + the line1 / landmark / deliveryNote split, and
// that the drop pin still comes from the live customer coords, not text.
// Run: npx tsx apps/rider/src/api/orders.selfcheck.ts
import assert from 'node:assert';
import { toRiderOrder } from './orders';

function raw(overrides: any = {}) {
  return {
    id: 'abcdef0000',
    status: 'out_for_delivery',
    placed_at: '2026-09-26T00:00:00Z',
    delivered_at: null,
    cancel_reason: null,
    trip_id: null,
    payment_method: 'cod',
    cash_to_collect: 250,
    rider_payout: 42,
    rider_payout_base: 30,
    rider_payout_extra_stop: 12,
    order_items: [],
    stores: { name: 'Kirana', phone: null, lat: 13.2, lng: 74.7, manual_address: 'Near Bus Stand', address_line: 'MG Rd geocoded', zones: { name: 'Kaup' } },
    users: { name: 'Asha', phone: '9' },
    addresses: { line1: 'Flat 3, Green Apt', landmark: 'Blue gate', latitude: 13.21, longitude: 74.71, delivery_instructions: 'Call on arrival' },
    ...overrides,
  };
}

// Store address: owner-typed manual_address wins.
let o = toRiderOrder(raw())!;
assert.equal(o.storeAddress, 'Near Bus Stand');
// No manual_address → reverse-geocoded line, then zone name.
o = toRiderOrder(raw({ stores: { ...raw().stores, manual_address: null } }))!;
assert.equal(o.storeAddress, 'MG Rd geocoded');
o = toRiderOrder(raw({ stores: { ...raw().stores, manual_address: null, address_line: null } }))!;
assert.equal(o.storeAddress, 'Kaup');

// Customer: address / landmark / note stay SEPARATE (not joined).
o = toRiderOrder(raw())!;
assert.equal(o.customerAddress, 'Flat 3, Green Apt');
assert.equal(o.landmark, 'Blue gate');
assert.equal(o.deliveryNote, 'Call on arrival');
// Drop pin = live customer coords, never derived from address text.
assert.deepEqual(o.customerCoords, { latitude: 13.21, longitude: 74.71 });

// Missing optional landmark/note → undefined, not "".
o = toRiderOrder(raw({ addresses: { line1: 'X', landmark: null, latitude: 1, longitude: 2, delivery_instructions: null } }))!;
assert.equal(o.landmark, undefined);
assert.equal(o.deliveryNote, undefined);

// Money comes from the backend: payout split and cash to collect.
o = toRiderOrder(raw())!;
assert.equal(o.payout, 42);
assert.equal(o.baseFare, 30);
assert.equal(o.extraStopFare, 12);
assert.equal(o.paymentMethod, 'cod');
assert.equal(o.cashToCollect, 250);
o = toRiderOrder(raw({ payment_method: 'online', cash_to_collect: 0 }))!;
assert.equal(o.paymentMethod, 'online');
assert.equal(o.cashToCollect, 0);
// Customer name/phone are the real ones, never placeholders.
assert.equal(o.customerName, 'Asha');
assert.equal(o.customerPhone, '9');

console.log('orders.selfcheck OK');

// The tip arrives inside rider_payout; RiderOrder shows it as its own line.
o = toRiderOrder(raw({ rider_payout: 62, rider_tip: 20, road_km: 4.3 }))!;
assert.equal(o.payout, 42);
assert.equal(o.tip, 20);
assert.equal(o.distanceKm, 4.3);
o = toRiderOrder(raw())!;
assert.equal(o.tip, undefined);

// The drop text: typed house details, then the pin's map address unless repeated.
o = toRiderOrder(raw({ addresses: { line1: 'Flat 3, Green Apt', landmark: null, latitude: 1, longitude: 2, delivery_instructions: null, map_address: 'Kaup Beach Rd, Kaup' } }))!;
assert.equal(o.customerAddress, 'Flat 3, Green Apt · Kaup Beach Rd, Kaup');
o = toRiderOrder(raw({ addresses: { line1: 'Flat 3, Kaup Beach Rd, Kaup', landmark: null, latitude: 1, longitude: 2, delivery_instructions: null, map_address: 'Kaup Beach Rd, Kaup' } }))!;
assert.equal(o.customerAddress, 'Flat 3, Kaup Beach Rd, Kaup');
assert.deepEqual(o.customerCoords, { latitude: 1, longitude: 2 });
