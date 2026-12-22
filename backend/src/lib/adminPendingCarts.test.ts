import { describe, expect, it } from 'vitest';
import { cartStage } from '@/lib/pendingCarts';

const now = Date.parse('2026-12-10T12:00:00Z');
const ago = (hours: number) => new Date(now - hours * 3600000).toISOString();
describe('admin pending carts stage', () => {
  it('follows the 24 h / 48 h / 7 day reminder rule', () => {
    expect(cartStage({ updatedAt: ago(3), remindersSent: 0 }, now).label).toBe('In cart');
    expect(cartStage({ updatedAt: ago(25), remindersSent: 0 }, now).label).toBe('Reminder due');
    expect(cartStage({ updatedAt: ago(30), remindersSent: 1 }, now).label).toBe('1 reminder sent');
    expect(cartStage({ updatedAt: ago(60), remindersSent: 2 }, now).label).toBe('2 reminders sent');
    expect(cartStage({ updatedAt: ago(24 * 8), remindersSent: 2 }, now).label).toBe('Gone quiet (7+ days)');
  });
});
