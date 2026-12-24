import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { fetchOrderHistory, type ApiOrder } from '../../../api/orders';
import { useAuthStore } from '../../../store/useAuthStore';
import { groupOrdersByTrip } from '../../../utils/tripLegs';
import { GIFT_WINDOW_MS, welcomeGiftProgress } from './welcomeGiftProgress';

const NO_DELIVERIES: string[] = [];

async function deliveredPurchases() {
  const orders: ApiOrder[] = [];
  let cursor: string | undefined;
  do {
    const page = await fetchOrderHistory(new URLSearchParams({ status: 'delivered' }), cursor);
    orders.push(...page.items);
    cursor = page.nextCursor ?? undefined;
    if (groupOrdersByTrip(orders).length >= 3) break;
  } while (cursor);
  return groupOrdersByTrip(orders).map(legs => {
    const delivered = legs.map(leg => leg.delivered_at).filter((date): date is string => !!date).sort().at(-1);
    if (!delivered || !Number.isFinite(Date.parse(delivered))) throw new Error('Delivery history is incomplete.');
    return delivered;
  });
}

export function useWelcomeGiftProgress() {
  const customerId = useAuthStore(state => state.customerId);
  const epoch = useAuthStore(state => state.sessionEpoch);
  const query = useQuery({ queryKey: ['my-orders', customerId, 'welcome-gifts', epoch], queryFn: deliveredPurchases,
    enabled: !!customerId, staleTime: 60_000, retry: 1, refetchOnWindowFocus: true });
  const { refetch } = query;
  const [now, setNow] = useState(Date.now);
  const deliveries = customerId ? query.data : NO_DELIVERIES;
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') { setNow(Date.now()); if (customerId) void refetch(); } });
    const latest = deliveries?.map(Date.parse).filter(Number.isFinite).sort((a, b) => b - a)[0];
    const remaining = latest ? latest + GIFT_WINDOW_MS - Date.now() : 0;
    const timer = remaining > 0 ? setTimeout(() => setNow(Date.now()), remaining + 1) : undefined;
    return () => { subscription.remove(); clearTimeout(timer); };
  }, [deliveries, customerId, refetch]);
  return { states: welcomeGiftProgress(deliveries, Math.max(now, query.dataUpdatedAt)), completed: deliveries?.length ?? 0 };
}
