// Data layer for RateDeliveryBar. Reads the same purchase-history query the
// active tracker and Purchase tab share (no extra fetch, no poll: the active
// tracker's own 30s poll is what sees the order flip to delivered). The shared
// 30s browse clock closes the card when its window runs out, and the existing
// review query hides it once rated (here or on any other surface).

import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../store/useAuthStore';
import { purchaseHistoryOptions } from '../purchases/historyQuery';
import { groupOrdersByTrip } from '../../utils/tripLegs';
import { mapOrderGroup, type PurchaseOrder } from '../../screens/purchase/data';
import { useBrowseClock } from '../../utils/useBrowseClock';
import { useOrderRating } from '../order-rating/useOrderRating';
import { deliveryToRate } from './deliveryToRate';
import { useRateCardDismissals } from './useRateCardDismissals';

export function useDeliveryToRate(): PurchaseOrder | null {
  const customerId = useAuthStore(state => state.customerId);
  const { data } = useInfiniteQuery(purchaseHistoryOptions(customerId));
  const now = useBrowseClock();
  const dismissed = useRateCardDismissals(state => state.ids);
  const orders = useMemo(() => groupOrdersByTrip(data?.pages[0]?.items ?? []).map(mapOrderGroup), [data]);
  const candidate = deliveryToRate(orders, now, dismissed);
  // visible = the review read succeeded and found no rating yet.
  const rating = useOrderRating(candidate?.orderId, !!candidate);
  return candidate && rating.visible ? candidate : null;
}
