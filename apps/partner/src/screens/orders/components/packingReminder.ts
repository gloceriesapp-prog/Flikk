import type { PartnerOrder } from '../data';

const EXTRA_MS = 3 * 60_000;

// Presentation-only reminder, not the server preparation SLA or a cancellation
// deadline. Never infer acceptance from the time the card first rendered.
export function packingReminder(order: Pick<PartnerOrder, 'status' | 'acceptedAtTimestamp' | 'scheduled' | 'deliverFromTimestamp' | 'preparationDeadlineTimestamp' | 'packingReminderMinutes' | 'containsNonVeg'>, now: number) {
  const accepted = order.acceptedAtTimestamp;
  if (order.status !== 'placed' || accepted == null || !Number.isFinite(accepted) || !Number.isFinite(now)) return null;
  // New accepted orders use their immutable server snapshot. Older rows
  // may use an explicit catalogue marker; missing markers never mean non-veg.
  const minutes = order.packingReminderMinutes === 35 ? 35 : order.packingReminderMinutes === 5 ? 5 : order.containsNonVeg === true ? 35 : 5;
  const normalMs = minutes * 60_000;
  let start = accepted;
  if (order.scheduled) {
    const slot = order.deliverFromTimestamp;
    const preparationDeadline = order.preparationDeadlineTimestamp;
    if (slot == null || preparationDeadline == null || !Number.isFinite(slot) || !Number.isFinite(preparationDeadline) || preparationDeadline <= accepted) return null;
    start = Math.max(accepted, slot - Math.max(preparationDeadline - accepted, normalMs));
  }
  const normalEnd = start + normalMs;
  const urgentEnd = normalEnd + EXTRA_MS;
  const phase = now < start ? 'waiting' : now < normalEnd ? 'normal' : now < urgentEnd ? 'urgent' : 'overdue';
  const end = phase === 'waiting' ? start : phase === 'normal' ? normalEnd : urgentEnd;
  return { phase, secondsLeft: Math.max(0, Math.ceil((end - now) / 1000)) };
}
