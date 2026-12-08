import { describe, expect, it } from 'vitest';
import { canAcceptNow, isWaitingScheduled, scheduledQueue } from '../../../apps/partner/src/features/scheduled-orders/scheduledOrder';

const order = (over: Partial<{ status: 'placed' | 'packed'; scheduled: boolean; acceptedAtTimestamp: number; deliverFromTimestamp: number; id: string }> = {}) =>
  ({ status: 'placed' as const, scheduled: true, acceptedAtTimestamp: undefined as number | undefined, deliverFromTimestamp: 0, id: 'o', ...over });

describe('partner scheduled orders', () => {
  it('waits for the shop to open before a scheduled order can be accepted; quick orders never wait', () => {
    expect(isWaitingScheduled(order())).toBe(true);
    expect(isWaitingScheduled(order(), true)).toBe(false);
    expect(isWaitingScheduled(order({ acceptedAtTimestamp: 1 }))).toBe(false);
    expect(isWaitingScheduled(order({ scheduled: false }))).toBe(false);
    expect(canAcceptNow(order(), false)).toBe(false);
    expect(canAcceptNow(order(), true)).toBe(true);
    expect(canAcceptNow(order({ scheduled: false }), false)).toBe(true);
  });
  it('lists scheduled orders still to pack, soonest slot first', () => {
    const list = scheduledQueue([order({ id: 'late', deliverFromTimestamp: 20 }), order({ id: 'quick', scheduled: false }),
      order({ id: 'packed', status: 'packed' }), order({ id: 'soon', deliverFromTimestamp: 10 })]);
    expect(list.map((item) => item.id)).toEqual(['soon', 'late']);
  });
});
