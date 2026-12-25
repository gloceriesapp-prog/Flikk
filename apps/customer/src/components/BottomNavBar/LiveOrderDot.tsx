import { useEffect } from 'react';
import { View } from 'react-native';
import { useActiveOrder } from '../../features/active-order-tracker/useActiveOrder';
import { useSeenOrderStore } from './useSeenOrderStore';

// A green dot on the Orders icon when a live order has something new. Opening
// Orders clears it; it comes back when the order moves to its next stage.
// Shares the purchase-history cache with the order pill, so it adds no request.
export function LiveOrderDot({ viewing }: { viewing: boolean }) {
  const order = useActiveOrder();
  const update = order ? `${order.orderId}:${order.statusKey}` : null;
  const seen = useSeenOrderStore(state => state.seen);
  const markSeen = useSeenOrderStore(state => state.markSeen);
  useEffect(() => { if (viewing && update) markSeen(update); }, [viewing, update, markSeen]);
  if (!update || viewing || seen === update) return null;
  return <View testID="live-order-dot" accessible accessibilityLabel="Order update" pointerEvents="none"
    style={{ position: 'absolute', top: -3, right: -5, width: 11, height: 11, borderRadius: 5.5, backgroundColor: '#22B14C',
      borderWidth: 2, borderColor: '#FFFFFF' }} />;
}
