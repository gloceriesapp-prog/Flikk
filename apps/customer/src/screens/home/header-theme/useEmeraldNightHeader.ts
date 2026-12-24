import { useDeliveredPurchaseCount } from './useDeliveredPurchaseCount';

const RETURNING_AFTER = 3;

// Delivered purchases, not app opens or cart additions, unlock the
// returning-shopper sky. Unknown/failed history keeps the welcome colour.
export function useEmeraldNightHeader(isAll: boolean, isFocused: boolean): boolean {
  const delivered = useDeliveredPurchaseCount(RETURNING_AFTER);
  return isAll && isFocused && Number.isSafeInteger(delivered) && delivered >= RETURNING_AFTER;
}
