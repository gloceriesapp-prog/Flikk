export const GIFT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
export type GiftState = 'available' | 'locked' | 'completed' | 'expired' | 'checking';

// Delivery timestamps represent completed purchases, with store legs grouped
// by trip by the reader. Cart additions and cancelled orders never advance it.
export function welcomeGiftProgress(deliveries: readonly string[] | undefined, now: number): GiftState[] {
  if (!deliveries) return ['checking', 'locked', 'locked'];
  const dates = deliveries.map(Date.parse).filter(date => Number.isFinite(date) && date <= now).sort((a, b) => a - b);
  return [0, 1, 2].map(index => {
    if (dates.length > index) return 'completed';
    if (dates.length < index) return 'locked';
    if (index > 0 && now >= dates[index - 1]! + GIFT_WINDOW_MS) return 'expired';
    return 'available';
  });
}
