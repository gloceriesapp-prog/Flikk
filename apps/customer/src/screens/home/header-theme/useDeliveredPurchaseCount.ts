import { useQuery } from '@tanstack/react-query';
import { fetchOrderHistory, type ApiOrder } from '../../../api/orders';
import { useAuthStore } from '../../../store/useAuthStore';
import { groupOrdersByTrip } from '../../../utils/tripLegs';

// Delivered purchases, shop legs of one trip counted once. Stops reading
// history once `enough` are found.
async function countDelivered(enough: number) {
  const orders: ApiOrder[] = [];
  let cursor: string | undefined;
  do {
    const page = await fetchOrderHistory(new URLSearchParams({ status: 'delivered' }), cursor);
    orders.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor && groupOrdersByTrip(orders).length < enough);
  return groupOrdersByTrip(orders).length;
}

export function useDeliveredPurchaseCount(enough: number): number {
  const customerId = useAuthStore(state => state.customerId);
  const epoch = useAuthStore(state => state.sessionEpoch);
  const { data } = useQuery({ queryKey: ['my-orders', customerId, 'delivered-count', epoch], queryFn: () => countDelivered(enough),
    enabled: !!customerId, staleTime: 60_000, retry: 1, refetchOnWindowFocus: true });
  return customerId ? data ?? 0 : 0;
}
