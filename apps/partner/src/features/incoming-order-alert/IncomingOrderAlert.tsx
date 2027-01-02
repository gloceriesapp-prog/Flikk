// Full-height decision panel; individual cards leave only after server confirmation.
import { useState } from 'react';
import { FlatList, Modal, Pressable, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../theme/tokens';
import { RejectReasonList } from '../../components/RejectReasonList';
import { OrderDetailItemRow } from '../../screens/order-detail/components/OrderDetailItemRow';
import type { PartnerOrder } from '../../screens/orders/data';
import { useIncomingOrderAlert } from './useIncomingOrderAlert';
import { useOrderPolling } from './useOrderPolling';
import { formatResponseCountdown, orderResponseTiming } from './orderResponseTiming';

type Controller = ReturnType<typeof useIncomingOrderAlert>;

export function IncomingOrderAlert() {
  useOrderPolling();
  const controller = useIncomingOrderAlert();
  const insets = useSafeAreaInsets();
  const { pending, open } = controller;
  return (
    <Modal visible={open && pending.length > 0} animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={() => {}}>
      <View accessibilityViewIsModal className="flex-1 bg-gray-100" style={{ paddingBottom: insets.bottom }}>
        <StatusBar style="light" />
        <View style={{ backgroundColor: colors.online, paddingTop: insets.top + 16, paddingBottom: 16, paddingHorizontal: 20 }}>
          <Text accessibilityRole="header" className="text-xl font-semibold text-white">{pending.length} new {pending.length === 1 ? 'order' : 'orders'}</Text>
          <Text className="mt-1 text-sm text-white/90">Accept or reject each order to continue</Text>
        </View>
        <FlatList data={pending} keyExtractor={order => order.id} extraData={controller}
          contentContainerStyle={{ paddingBottom: 24 }}
          renderItem={({ item }) => <IncomingOrderCard order={item} controller={controller} />} />
      </View>
    </Modal>
  );
}

function IncomingOrderCard({ order, controller }: { order: PartnerOrder; controller: Controller }) {
  const [choosingReason, setChoosingReason] = useState(false);
  const { now, busyId, error, onAccept, onDecline } = controller;
  const timing = orderResponseTiming(order, now);
  const busy = busyId !== null;
  const expired = timing?.expired ?? false;
  const amount = (value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  return (
    <View className="mb-2 gap-3 bg-white p-4">
      <View className="flex-row items-center justify-between gap-3">
        <Text className="flex-1 text-base font-semibold text-ink" numberOfLines={1}>ID: {order.orderNumber}</Text>
        <Text className="text-sm text-ink/70">{order.placedAtTime}</Text>
      </View>
      {order.preorderWindow && <Text className="text-sm text-ink/70">Scheduled: {order.preorderWindow}</Text>}
      <Text className="text-sm text-ink/70">{order.customerName}</Text>
      <View className="border-y border-gray-100 py-1">
        {order.items.map((item, index) => <OrderDetailItemRow key={`${item.productId}:${index}`} item={item} />)}
      </View>
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-2">
          <Text className="text-base text-ink/70">Total bill</Text>
          <Text className="rounded border border-gray-200 px-1.5 py-0.5 text-xs font-semibold text-ink">{order.paymentMode === 'paid_online' ? 'PAID' : 'COD'}</Text>
        </View>
        <Text className="text-lg font-semibold text-ink">{amount(order.total)}</Text>
      </View>
      {timing?.urgent && <Text accessibilityLiveRegion="polite" style={{ color: colors.danger }} className="text-sm font-medium">
        {expired ? 'Response time ended. Waiting for server confirmation…' : 'Urgent: this order will be rejected if nobody responds.'}
      </Text>}
      {!timing && <Text className="text-sm text-ink/60">Confirming the response deadline…</Text>}
      {error?.id === order.id && <Text accessibilityRole="alert" className="text-sm text-danger">{error.message}</Text>}
      {choosingReason ? <RejectReasonList items={order.items} busy={busy || expired}
        onPick={(reason, products) => void onDecline(order.id, reason, products)} onBack={() => setChoosingReason(false)} /> : (
        <View className="flex-row gap-3">
          <Pressable onPress={() => setChoosingReason(true)} disabled={busy || expired} accessibilityRole="button" accessibilityLabel={`Reject ${order.orderNumber}`}
            accessibilityState={{ disabled: busy || expired }} className="items-center justify-center rounded-xl border px-5 py-4"
            style={{ borderColor: colors.danger, opacity: busy || expired ? 0.5 : 1 }}>
            <Text style={{ color: colors.danger }} className="text-base font-semibold">Reject</Text>
          </Pressable>
          <Pressable onPress={() => void onAccept(order.id)} disabled={busy || expired} accessibilityRole="button" accessibilityLabel={`Accept ${order.orderNumber}`}
            accessibilityState={{ disabled: busy || expired }} className="flex-1 items-center justify-center rounded-xl px-3 py-4"
            style={{ backgroundColor: timing?.urgent ? colors.danger : colors.online, opacity: busy || expired ? 0.6 : 1 }}>
            <Text className="text-base font-semibold text-white" style={{ fontVariant: ['tabular-nums'] }}>
              {busyId === order.id ? 'Saving…' : expired ? 'Time ended' : `Accept${timing ? ` (${formatResponseCountdown(timing.secondsLeft)})` : ''}`}
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}
