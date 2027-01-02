import { expect, it } from 'vitest';
import { orderResponseTiming, pendingIncomingOrders } from '../../../apps/partner/src/features/incoming-order-alert/orderResponseTiming';
import type { PartnerOrder } from '../../../apps/partner/src/screens/orders/data';
const order = { id: 'one', status: 'placed', paymentMode: 'cod', placedAtTimestamp: -10000,
  acceptWindowStartTimestamp: 0, acceptanceDeadlineTimestamp: 300000, storeResponsePolicyVersion: 1 } as PartnerOrder;
it('anchors all five-minute phases to server visibility, not presentation time', () => {
  expect(orderResponseTiming(order, 0)).toMatchObject({ secondsLeft: 180, urgent: false, expired: false, cues: ['one:0'] });
  expect(orderResponseTiming(order, 89999)?.secondsLeft).toBe(91);
  expect(orderResponseTiming(order, 90000)).toMatchObject({ secondsLeft: 90, cues: ['one:1'] });
  expect(orderResponseTiming(order, 180000)).toMatchObject({ urgent: true, secondsLeft: 120, cues: ['one:2'] });
  expect(orderResponseTiming(order, 240000)).toMatchObject({ urgent: true, secondsLeft: 60, cues: [] });
  expect(orderResponseTiming(order, 300000)).toMatchObject({ expired: true, secondsLeft: 0, cues: [] });
});
it('skips old bells after delayed ticks or resume and never invents a deadline', () => {
  expect(orderResponseTiming(order, 105000)?.cues).toEqual([]);
  expect(orderResponseTiming(order, 190000)?.cues).toEqual([]);
  expect(orderResponseTiming({ ...order, acceptanceDeadlineTimestamp: undefined }, 0)).toBeNull();
  expect(orderResponseTiming({ ...order, acceptanceDeadlineTimestamp: NaN }, 0)).toBeNull();
  expect(orderResponseTiming({ ...order, acceptanceDeadlineTimestamp: -1 }, 0)).toBeNull();
});
it('retains legacy, bulk and scheduled server deadlines without applying new phases', () => {
  for (const extra of [{}, { isBulk: true }, { scheduled: true }]) {
    const old = { ...order, ...extra, storeResponsePolicyVersion: undefined, acceptanceDeadlineTimestamp: 600000 };
    expect(orderResponseTiming(old, 180000)).toMatchObject({ urgent: false, secondsLeft: 420, cues: [] });
    expect(orderResponseTiming(old, 300000)?.cues).toEqual(['one:1']);
  }
});
it('keeps multiple pending cards until independently handled; excludes unpaid or terminal orders', () => {
  const other = { ...order, id: 'two' };
  const queue = [order, other, { ...order, id: 'accepted', acceptedAtTimestamp: 1 },
    { ...order, id: 'unpaid', paymentMode: 'awaiting_payment' as const },
    { ...order, id: 'cancelled', status: 'cancelled' as const }];
  expect(pendingIncomingOrders(queue, new Set()).map(o => o.id)).toEqual(['one', 'two']);
  expect(pendingIncomingOrders(queue, new Set(['one'])).map(o => o.id)).toEqual(['two']);
  expect(pendingIncomingOrders(queue, new Set(['one', 'two']))).toEqual([]);
});
