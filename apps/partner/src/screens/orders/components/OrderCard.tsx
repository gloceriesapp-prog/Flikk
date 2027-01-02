import { memo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Clock01Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../components/AppIcon';
import { colors } from '../../../theme/tokens';
import { formatRemainingTime, getRemainingAcceptMs } from '../../../features/order-expiry/orderExpiry';
import { formatResponseCountdown } from '../../../features/incoming-order-alert/orderResponseTiming';
import { useNow } from '../../../features/order-expiry/useCountdownRemaining';
import { useOrdersStore } from '../../../store/useOrdersStore';
import { useAuthStore } from '../../../store/useAuthStore';
import { useStoreProfileStore } from '../../../store/useStoreProfileStore';
import { AcceptWhenOpenNote, ScheduledTag, canAcceptNow } from '../../../features/scheduled-orders';
import { OrderDetailItemRow } from '../../order-detail/components/OrderDetailItemRow';
import type { PartnerOrder, PartnerOrderStatus } from '../data';
import { PackingChecklist } from '../../../features/packing/PackingChecklist';
import { packingReminder } from './packingReminder';

interface Props {
  order: PartnerOrder;
  onAcknowledge: (orderId: string) => Promise<void>;
  onMarkPacked: (orderId: string) => Promise<void>;
  onViewOrder: () => void;
}

const STATUS: Record<PartnerOrderStatus, { label: string; color: string }> = {
  placed: { label: 'PENDING', color: colors.gold },
  packed: { label: 'READY', color: colors.coral },
  out_for_delivery: { label: 'OUT FOR DELIVERY', color: colors.primary },
  delivered: { label: 'DELIVERED', color: colors.success },
  failed: { label: 'DELIVERY FAILED', color: colors.danger },
  cancelled: { label: 'CANCELLED', color: colors.danger },
};

export const OrderCard = memo(function OrderCard({ order, onAcknowledge, onMarkPacked, onViewOrder }: Props) {
  const acknowledged = useOrdersStore(state => state.acknowledgedOrderIds.has(order.id));
  const isPlaced = order.status === 'placed';
  const accepted = order.acceptedAtTimestamp != null || acknowledged;
  const pending = isPlaced && !accepted;
  const preparing = isPlaced && accepted;
  const storeOpen = useStoreProfileStore(state => state.profile.isOpen && !state.profile.adminSuspended);
  const waitingForOpen = pending && !canAcceptNow(order, storeOpen);
  const now = useNow(isPlaced);
  const reminder = packingReminder(order, now);
  const urgent = reminder?.phase === 'urgent' || reminder?.phase === 'overdue';
  const acceptanceRemaining = getRemainingAcceptMs(order, now);
  const acceptanceExpired = pending && acceptanceRemaining <= 0;
  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const status = preparing ? { label: 'PACKING', color: colors.primary } : STATUS[order.status];
  const [packingOpen, setPackingOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const actionLock = useRef(false);

  async function submit(operation: (id: string) => Promise<void>) {
    if (actionLock.current) return;
    actionLock.current = true;
    const epoch = useAuthStore.getState().sessionEpoch;
    setBusy(true); setError(null);
    try { await operation(order.id); }
    catch (cause) {
      if (epoch === useAuthStore.getState().sessionEpoch) setError(cause instanceof Error ? cause.message : 'Could not update this order. Please retry.');
    } finally {
      actionLock.current = false;
      if (epoch === useAuthStore.getState().sessionEpoch) setBusy(false);
    }
  }

  return (
    <View className="gap-3 rounded-2xl bg-white p-4">
      <View className="flex-row items-center justify-between gap-3">
        <Text className="min-w-0 flex-1 text-[15px] font-semibold text-ink" numberOfLines={1}>ID: {order.orderNumber}</Text>
        <Text className="text-[13px] font-medium text-ink/60">{order.placedAtTime}</Text>
      </View>
      <View className="flex-row flex-wrap items-center gap-2">
        <View className="rounded-md px-2 py-1" style={{ backgroundColor: `${status.color}16` }}>
          <Text className="text-[11px] font-semibold" style={{ color: status.color }}>{status.label}</Text>
        </View>
        {order.isBulk && <Text className="text-[11px] font-semibold text-ink/60">BULK</Text>}
        {order.preorderWindow && <ScheduledTag window={order.preorderWindow} />}
      </View>
      <Text className="text-[12px] font-medium text-ink/60">{order.items.length} {order.items.length === 1 ? 'item' : 'items'} · {units} {units === 1 ? 'unit' : 'units'}</Text>
      <View className="border-y border-gray-100 py-1">
        {order.items.slice(0, 3).map((item, index) => <OrderDetailItemRow key={`${item.productId}:${index}`} item={item} />)}
      </View>
      {order.items.length > 3 && <Pressable accessibilityRole="button" onPress={() => preparing ? setPackingOpen(true) : onViewOrder()} className="min-h-11 justify-center"><Text className="font-semibold text-primary">View {order.items.length - 3} more items</Text></Pressable>}
      {preparing && <Pressable accessibilityRole="button" onPress={() => setPackingOpen(true)} className="min-h-11 justify-center rounded-xl bg-gray-100 px-4"><Text className="font-semibold text-primary">Pick order · {order.items.filter(item => item.packingState && item.packingState !== 'pending').length}/{order.items.length}</Text></Pressable>}
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-2">
          <Text className="text-[13px] text-ink/60">Total bill</Text>
          <Text className="rounded border border-gray-200 px-1.5 py-0.5 text-[10px] font-semibold text-ink">
            {order.paymentMode === 'paid_online' ? 'PAID' : order.paymentMode === 'cod' ? 'COD' : 'PAYMENT PENDING'}
          </Text>
        </View>
        <Text className="text-[17px] font-semibold text-ink">₹{order.total.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</Text>
      </View>
      {preparing && urgent && <Text accessibilityLiveRegion="polite" className="text-[12px] font-medium text-danger">
        {reminder?.phase === 'overdue' ? 'Packing is overdue. Finish packing and mark Ready.' : 'Please finish packing and mark Ready.'}
      </Text>}
      {preparing && reminder?.phase === 'waiting' && <Text className="text-[12px] text-ink/60">Preparation reminder starts closer to the delivery slot.</Text>}
      {error && <Text accessibilityRole="alert" className="text-sm text-danger">{error}</Text>}
      {waitingForOpen ? <AcceptWhenOpenNote /> : (
        <View className="flex-row items-center gap-2.5">
          {(preparing || pending) && <Pressable
            onPress={() => preparing ? setPackingOpen(true) : void submit(onAcknowledge)}
            disabled={busy || acceptanceExpired} accessibilityRole="button"
            accessibilityLabel={`${pending ? 'Accept' : 'Mark ready'} ${order.orderNumber}`}
            accessibilityHint={preparing ? 'Confirms this order is packed and ready for pickup' : 'Accept this order to start packing'}
            accessibilityState={{ disabled: busy || acceptanceExpired, busy }}
            className="min-h-[50px] flex-1 flex-row items-center justify-center gap-2 rounded-xl px-3 py-3"
            style={{ backgroundColor: pending ? colors.online : urgent ? colors.danger : colors.primary, opacity: busy || acceptanceExpired ? 0.6 : 1 }}>
            <Text className="text-[14px] font-semibold text-white" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={{ fontVariant: ['tabular-nums'] }}>
              {busy ? 'Saving…' : acceptanceExpired ? 'Expired' : pending ? 'Accept' : `Order ready${reminder && reminder.phase !== 'waiting' ? ` (${formatResponseCountdown(reminder.secondsLeft)})` : ''}`}
            </Text>
            {!busy && !acceptanceExpired && pending && <>
              <AppIcon icon={Clock01Icon} size={14} color="#FFFFFF" />
              <Text className="text-[14px] font-semibold text-white" style={{ fontVariant: ['tabular-nums'] }}>
                {formatRemainingTime(acceptanceRemaining)}
              </Text>
            </>}
          </Pressable>}
          {!pending && <Pressable onPress={onViewOrder} disabled={busy} accessibilityRole="button" accessibilityLabel={`View ${order.orderNumber}`}
            accessibilityState={{ disabled: busy }} className="min-h-[50px] items-center justify-center rounded-xl bg-gray-100 px-5 py-3"
            style={{ flex: preparing || pending ? undefined : 1, opacity: busy ? 0.6 : 1 }}>
            <Text className="text-[14px] font-semibold text-ink">View</Text>
          </Pressable>}
        </View>
      )}
      {packingOpen && <PackingChecklist initialOrder={order} onClose={() => setPackingOpen(false)} onReady={() => onMarkPacked(order.id)} />}
    </View>
  );
});
