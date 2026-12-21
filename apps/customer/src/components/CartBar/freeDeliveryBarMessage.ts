import type { DeliverySettings } from '../../api/deliverySettings';
import { translateUI } from '../../features/language/translate';

/**
 * Formats the secondary nudge pill shown above the floating CartBar when no
 * higher-priority welcome delivery offer is active.
 */
export function freeDeliveryBarMessage(
  subtotal: number,
  settings?: Pick<DeliverySettings, 'freeDeliveryEnabled' | 'freeDeliveryThreshold'>,
): string | null {
  if (!settings || !settings.freeDeliveryEnabled) return null;
  const threshold = settings.freeDeliveryThreshold;
  if (!Number.isFinite(threshold) || threshold <= 0 || !Number.isFinite(subtotal) || subtotal < 0) {
    return null;
  }
  if (subtotal >= threshold) {
    return translateUI('cart.bar.freeDeliveryUnlocked', undefined, 'Free delivery unlocked');
  }
  const remaining = Math.ceil(threshold - subtotal);
  return translateUI(
    'cart.bar.freeDeliveryRemaining',
    { value1: remaining },
    'Add ₹{value1} more for free delivery',
  );
}
