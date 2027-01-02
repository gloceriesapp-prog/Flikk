import { expect, it } from 'vitest';
import { packingReminder } from '../../../apps/partner/src/screens/orders/components/packingReminder';
import type { PartnerOrder } from '../../../apps/partner/src/screens/orders/data';
const order = { status: 'placed', acceptedAtTimestamp: 10000, preparationDeadlineTimestamp: 1210000 } as PartnerOrder;
it('starts at five minutes from server acceptance, then three minutes red, then overdue', () => {
  expect(packingReminder(order, 10000)).toEqual({ phase: 'normal', secondsLeft: 300 });
  expect(packingReminder(order, 309999)).toEqual({ phase: 'normal', secondsLeft: 1 });
  expect(packingReminder(order, 310000)).toEqual({ phase: 'urgent', secondsLeft: 180 });
  expect(packingReminder(order, 489999)).toEqual({ phase: 'urgent', secondsLeft: 1 });
  expect(packingReminder(order, 490000)).toEqual({ phase: 'overdue', secondsLeft: 0 });
});
it('does not restart after reload, delayed ticks or background time', () => {
  expect(packingReminder(order, 420000)).toEqual({ phase: 'urgent', secondsLeft: 70 });
  expect(packingReminder({ ...order }, 99999999)).toEqual({ phase: 'overdue', secondsLeft: 0 });
  expect(order.preparationDeadlineTimestamp).toBe(1210000);
});
it('never fabricates acceptance, invalid timestamps, or timers for settled orders', () => {
  for (const changed of [{ acceptedAtTimestamp: undefined }, { acceptedAtTimestamp: NaN },
    { status: 'packed' as const }, { status: 'out_for_delivery' as const },
    { status: 'delivered' as const }, { status: 'failed' as const }, { status: 'cancelled' as const }]) {
    expect(packingReminder({ ...order, ...changed }, 10000)).toBeNull();
  }
  expect(packingReminder(order, NaN)).toBeNull();
});
it('waits until the scheduled slot preparation lead, never ages urgent overnight', () => {
  const scheduled = { ...order, scheduled: true, deliverFromTimestamp: 10000000 };
  const start = 10000000 - 1200000;
  expect(packingReminder(scheduled, 10000)?.phase).toBe('waiting');
  expect(packingReminder(scheduled, start)).toEqual({ phase: 'normal', secondsLeft: 300 });
  expect(packingReminder(scheduled, start + 300000)).toEqual({ phase: 'urgent', secondsLeft: 180 });
  expect(packingReminder({ ...scheduled, deliverFromTimestamp: 10000 }, 10000)?.phase).toBe('normal');
});
it('does not invent scheduled preparation lead time when the server snapshot is absent', () => {
  expect(packingReminder({ ...order, scheduled: true }, 10000)).toBeNull();
  expect(packingReminder({ ...order, scheduled: true, deliverFromTimestamp: 10000000, preparationDeadlineTimestamp: 10000 }, 10000)).toBeNull();
});

it('gives explicitly non-veg or mixed legacy baskets 35 minutes then three minutes urgent', () => {
  const nonVeg = { ...order, containsNonVeg: true };
  expect(packingReminder(nonVeg, 10000)).toEqual({ phase: 'normal', secondsLeft: 2100 });
  expect(packingReminder(nonVeg, 2109999)).toEqual({ phase: 'normal', secondsLeft: 1 });
  expect(packingReminder(nonVeg, 2110000)).toEqual({ phase: 'urgent', secondsLeft: 180 });
  expect(packingReminder(nonVeg, 2290000)).toEqual({ phase: 'overdue', secondsLeft: 0 });
});
it('prefers immutable server duration over later catalogue edits and ignores invalid duration values', () => {
  expect(packingReminder({ ...order, containsNonVeg: false, packingReminderMinutes: 35 }, 10000)?.secondsLeft).toBe(2100);
  expect(packingReminder({ ...order, containsNonVeg: true, packingReminderMinutes: 5 }, 10000)?.secondsLeft).toBe(300);
  expect(packingReminder({ ...order, packingReminderMinutes: NaN }, 10000)?.secondsLeft).toBe(300);
  expect(packingReminder({ ...order, packingReminderMinutes: 9999 }, 10000)?.secondsLeft).toBe(300);
});
it('starts scheduled non-veg preparation at least 35 minutes before the slot', () => {
  const scheduled = { ...order, packingReminderMinutes: 35, scheduled: true, deliverFromTimestamp: 10000000 };
  expect(packingReminder(scheduled, 7900000)).toEqual({ phase: 'normal', secondsLeft: 2100 });
  expect(packingReminder(scheduled, 10000000)).toEqual({ phase: 'urgent', secondsLeft: 180 });
});
