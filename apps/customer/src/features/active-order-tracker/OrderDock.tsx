// The card above the bottom nav, through the whole order lifecycle:
//   placed / packed / on the way -> ActiveOrderBar (live status + ETA)
//   delivered                    -> RateDeliveryBar (closes when rated, on ×,
//                                   or 15 min after delivery)
//   otherwise                    -> nothing
// One owner for the measured height, so the cart above it never jumps or
// keeps space for a card that's gone.

import { useEffect } from 'react';
import { ActiveOrderBar } from './ActiveOrderBar';
import { RateDeliveryBar } from './RateDeliveryBar';
import { useActiveOrder } from './useActiveOrder';
import { useDeliveryToRate } from './useDeliveryToRate';

export function OrderDock({ onHeightChange, navigationBarHeight }: { onHeightChange?: (height: number) => void; navigationBarHeight?: number }) {
  const active = useActiveOrder();
  const toRate = useDeliveryToRate();
  const shown = active ? `active:${active.orderId}` : toRate ? `rate:${toRate.orderId}` : null;
  // The incoming card reports its own height on layout; only clear it here.
  useEffect(() => { if (!shown) onHeightChange?.(0); }, [shown, onHeightChange]);

  if (active) return <ActiveOrderBar active={active} onHeightChange={onHeightChange} navigationBarHeight={navigationBarHeight} />;
  if (toRate) return <RateDeliveryBar order={toRate} onHeightChange={onHeightChange} navigationBarHeight={navigationBarHeight} />;
  return null;
}
