// Reminder stage shown on the Pending carts page. Mirrors the backend rule
// (migration 20261207090000): push at 24 h, again at 48 h, nothing after 7 days.
import type { PendingCart } from '@/app/api/pending-carts/route';

const HOUR = 3600000;
export function cartStage(cart: Pick<PendingCart, 'updatedAt' | 'remindersSent'>, now = Date.now()) {
  const age = now - new Date(cart.updatedAt).getTime();
  if (age > 7 * 24 * HOUR) return { label: 'Gone quiet (7+ days)', tone: 'bg-gray-100 text-muted' };
  if (cart.remindersSent >= 2) return { label: '2 reminders sent', tone: 'bg-red-50 text-danger' };
  if (cart.remindersSent === 1) return { label: '1 reminder sent', tone: 'bg-amber-50 text-amber-600' };
  return age >= 24 * HOUR
    ? { label: 'Reminder due', tone: 'bg-blue-50 text-brand' }
    : { label: 'In cart', tone: 'bg-green-50 text-success' };
}
