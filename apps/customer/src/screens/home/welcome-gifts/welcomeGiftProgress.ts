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

export type GiftCardKind = 'open' | 'delivered' | 'expired' | 'locked';

// One look per gift. An available gift whose reward isn't configured stays
// locked (never "₹0 off"); still-checking history also shows locked.
export function giftCardKind(state: GiftState, configured: boolean): GiftCardKind {
  if (state === 'available') return configured ? 'open' : 'locked';
  if (state === 'completed') return 'delivered';
  if (state === 'expired') return 'expired';
  return 'locked';
}

// Yellow line: filled through delivered gifts, then halfway to the next one.
export function giftProgressFill(states: readonly GiftState[]): number {
  if (states[0] === 'checking') return 0;
  const delivered = states.filter(state => state === 'completed').length;
  return Math.min(1, (delivered + 0.5) / (states.length - 1));
}
