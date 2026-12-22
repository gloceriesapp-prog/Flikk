import type { CheckoutQuote } from '../../../../api/checkout';
import { bookingDates, daysAhead, slotOpen, type CartPreorder, type PreorderSlot } from '../../../../store/preorder';

// Scheduled delivery is offered for tomorrow only (one day, its slots).
type Schedule = NonNullable<CheckoutQuote['schedule']>;

export function scheduleSlots(schedule: Schedule): PreorderSlot[] {
  return schedule.slots.map((raw) => ({ id: raw.id, label: raw.label, startsMinute: raw.starts_minute, endsMinute: raw.ends_minute }));
}

// Tomorrow's date (YYYY-MM-DD, India time), the only day a cart can be scheduled.
export function tomorrowDate(now = new Date()): string {
  return bookingDates(now).find((date) => daysAhead(date, now) === 1)!;
}

// Tomorrow's slots that can still be booked (2 h notice; always true for
// tomorrow's daytime slots, kept so the rule lives in one place).
export function tomorrowSlots(slots: PreorderSlot[], now = new Date()): PreorderSlot[] {
  const date = tomorrowDate(now);
  return slots.filter((slot) => slotOpen(date, slot, now));
}

// A chosen time still fits this cart: tomorrow, an offered slot, one shop.
// No choice is fine unless the cart must be scheduled (pre-order fish).
export function scheduleChoiceValid(schedule: Schedule, chosen: CartPreorder | null, now = new Date()): boolean {
  if (!chosen) return !schedule.required;
  if (!schedule.oneShop || chosen.date !== tomorrowDate(now)) return false;
  return tomorrowSlots(scheduleSlots(schedule), now).some((slot) => slot.id === chosen.slotId);
}
