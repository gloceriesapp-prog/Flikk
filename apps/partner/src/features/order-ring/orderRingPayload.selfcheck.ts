// Runnable self-check: `npx tsx src/features/order-ring/orderRingPayload.selfcheck.ts`
// from apps/partner. Pins the payload backend merchantMessage() sends, so an
// app/API drift is caught here instead of as a silent missed order.
import assert from 'node:assert';
import { parseOrderRing } from './orderRingPayload';

const sent = { type: 'order_ring', orderId: 'order-1', notificationId: 'event-1', ringTitle: 'New order received', ringBody: 'Open Gloceries Partner to review the new order.' };
assert.deepEqual(parseOrderRing(JSON.stringify(sent)), { orderId: 'order-1', title: 'New order received', body: 'Open Gloceries Partner to review the new order.' });

// Missing texts fall back instead of ringing with an empty notification.
assert.deepEqual(parseOrderRing(JSON.stringify({ type: 'order_ring', orderId: 'o2' })), { orderId: 'o2', title: 'New order received', body: 'Open Gloceries Partner to accept.' });

// Anything else never rings.
for (const value of [undefined, null, 5, '', 'not json', JSON.stringify({ type: 'new_order', orderId: 'o1' }), JSON.stringify({ type: 'order_ring' }), JSON.stringify({ type: 'order_ring', orderId: '' })]) {
  assert.equal(parseOrderRing(value), null, `must not ring for ${String(value)}`);
}

console.log('orderRingPayload.selfcheck: all cases OK');
