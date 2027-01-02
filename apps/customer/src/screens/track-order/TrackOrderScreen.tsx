import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
import { PAGE_TITLE_CLASS_NAME } from '../../theme/typography';
import { useAuthStore } from '../../store/useAuthStore';
import { useEffect, useState } from 'react';
import { Cancel01Icon, CustomerService01Icon, EllipsisVerticalIcon } from '@hugeicons/core-free-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert, Modal, Pressable, ScrollView, View } from 'react-native';
import { ScreenStatusBar as StatusBar } from '../../components/ScreenStatusBar';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppIcon } from '../../components/AppIcon';
import { actionColors, colors } from '../../theme/tokens';
import { cancelDelayedOrder, cancelOrder, type ApiOrder } from '../../api/orders';
import { cancelTrip, type TripCancellation, type ApiTrip } from '../../api/trips';
import { useTracking } from './state/useTracking';
import { TrackingFeedback } from './components/TrackingFeedback';
import { TripCancellationResult } from './components/TripCancellationResult';
import { representativeLeg } from '../../utils/tripLegs';
import { CancelOrderModal } from './components/CancelOrderModal';
import { DeliveredCard } from './components/DeliveredCard';
import { DeliveredFooter, ThanksNote } from './components/DeliveredFooter';
import { DeliveryRiderCard } from './components/DeliveryRiderCard';
import { OnTheWayCard } from './components/OnTheWayCard';
import { RiderLiveMap } from './components/RiderLiveMap';
import { useRiderLocation } from './state/useRiderLocation';
import { MeatOrderNotes } from './components/MeatOrderNotes';
import { OrderInfoCard } from './components/OrderInfoCard';
import { DeliveryDetailsSection } from './sections/delivery-details/DeliveryDetailsSection';
import { OrderSummarySection } from './sections/order-summary/OrderSummarySection';
import type { AppStackParamList } from '../../navigation/types';
import { IconlyArrowLeft } from '../../components/icons/iconly';
import { registerNotifications } from '../../features/notifications/native';
import { useStoreReviewPrompt } from '../../features/store-review/useStoreReviewPrompt';
import { useTrackingPreview } from './state/trackingPreview';

type Props = NativeStackScreenProps<AppStackParamList, 'TrackOrder'>;

function isCancellable(status: string): boolean {
  return status === 'placed' || status === 'packed';
}

function TrackingDetails({ navigation, route }: Props) {
  useLanguageRender();
  const customerId = useAuthStore(state => state.customerId);
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const { orderId, isTrip } = route.params;

  const tracking = useTracking(orderId, !!isTrip);
  const { order, trip } = tracking;
  const legs = trip?.orders ?? [];
  const beforePickup = isTrip ? legs.some(l => isCancellable(l.status)) : !!order && isCancellable(order.status);
  const outForDelivery = isTrip
    ? !beforePickup && legs.some(l => l.status === 'out_for_delivery')
    : order?.status === 'out_for_delivery';
  const showMap = beforePickup || outForDelivery;
  const riderLocation = useRiderLocation(orderId, !!isTrip, showMap, outForDelivery);
  // After a good delivery, maybe the OS store-review popup (features/store-review).
  useStoreReviewPrompt(isTrip ? trip?.orders : order ? [order] : undefined, !useTrackingPreview());
  const liveMap = showMap ? (
    <RiderLiveMap
      outForDelivery={outForDelivery}
      response={riderLocation.data}
      route={riderLocation.route}
      plannedRoute={riderLocation.plannedRoute}
      onOffRoute={riderLocation.reroute}
      fetchedAt={riderLocation.fetchedAt}
    />
  ) : null;
  const [cancellationResult, setCancellationResult] = useState<TripCancellation>();
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [keepWaiting, setKeepWaiting] = useState(false);
  // The SLA's late-order message (push opens this screen): keep waiting, or
  // cancel with a full refund while the order is still at the store.
  const delayedLeg = (isTrip ? legs : order ? [order] : []).find(l => l.sla_prompted_at && isCancellable(l.status) && !l.picked_up_at);
  // Mirrors the old CancelOrderCard render guards: a single order is
  // cancellable while placed/packed; a trip while at least one leg is still
  // cancellable and no leg has moved past that window (bar already-cancelled
  // legs). Drives whether the 3-dot menu offers Cancel at all.
  const canCancel = isTrip
    ? legs.some((l) => isCancellable(l.status)) && legs.every((l) => isCancellable(l.status) || l.status === 'cancelled')
    : !!order && isCancellable(order.status);
  const queryClient = useQueryClient();
  const cancellationDetails: TripCancellation | undefined = cancellationResult || legs.some(leg => leg.status === 'cancelled' && !leg.leg_declined_at) ? {
    outcome: legs.every(leg => leg.status === 'cancelled') ? 'cancelled' : 'blocked',
    shops: legs.map(leg => ({ order_id: leg.id, store_name: leg.stores?.name ?? 'Shop', status: leg.status,
      outcome: leg.status === 'cancelled' ? 'cancelled' : isCancellable(leg.status) ? 'not_cancelled' : 'blocked',
      refund_status: leg.refund_status,
    })), refund: trip?.cancellation_refund ?? null,
  } : undefined;
  const cancelMutation = useMutation({
    mutationFn: async (reason: string) => {
      if (isTrip) {
        return cancelTrip(orderId, reason);
      } else {
        await cancelOrder(orderId, reason);
      }
    },
    onSuccess: (result) => {
      if (result) {
        setCancellationResult(result);
        queryClient.setQueryData<ApiTrip>(['trip', orderId, customerId], current => current ? { ...current,
          status: result.outcome === 'cancelled' ? 'cancelled' : current.status, cancellation_refund: result.refund,
          orders: current.orders?.map(order => ({ ...order, status: (result.shops.find(shop => shop.order_id === order.id)?.status ?? order.status) as ApiOrder['status'] })),
        } : current);
      }
      void queryClient.invalidateQueries({ queryKey: isTrip ? ['trip-live', orderId, customerId] : ['order-live', orderId, customerId] });
      void queryClient.invalidateQueries({ queryKey: ['my-orders', customerId] });
      queryClient.invalidateQueries({ queryKey: isTrip ? ['trip', orderId, customerId] : ['order', orderId, customerId] });
      setIsCancelModalOpen(false);
    },
    onError: () => {
      Alert.alert('Cancellation not confirmed', 'Your request may have reached us. Refresh tracking or retry to check the outcome.');
    },
  });

  const delayCancel = useMutation({
    mutationFn: (id: string) => cancelDelayedOrder(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: isTrip ? ['trip-live', orderId, customerId] : ['order-live', orderId, customerId] });
      void queryClient.invalidateQueries({ queryKey: ['my-orders', customerId] });
      void queryClient.invalidateQueries({ queryKey: isTrip ? ['trip', orderId, customerId] : ['order', orderId, customerId] });
    },
    onError: () => Alert.alert('Could not cancel', 'Your order may already be on its way. Refresh tracking to check.'),
  });
  const delayPrompt = delayedLeg && canCancel && !keepWaiting ? (
    <View className="w-full gap-3 rounded-2xl bg-white p-4">
      <Text className="text-[15px] font-semibold text-ink">{translateUI("ui.b887d8f4b8d2ddf1", undefined, "Your order is taking longer than usual")}</Text>
      <Text className="text-[13.5px] text-gray-500">{translateUI("ui.f65483e050f6c74b", undefined, "Keep waiting, or cancel now for a full refund.")}</Text>
      <View className="flex-row gap-2">
        <Pressable accessibilityRole="button" onPress={() => setKeepWaiting(true)} className="flex-1 items-center rounded-xl border border-gray-200 py-2.5">
          <Text className="text-[14px] font-semibold text-ink">{translateUI("ui.b9ad2e4e8954b13e", undefined, "Keep waiting")}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={delayCancel.isPending} onPress={() => delayCancel.mutate(delayedLeg.id)} className="flex-1 items-center rounded-xl py-2.5" style={{ backgroundColor: actionColors.fill }}>
          <Text className="text-[14px] font-semibold text-white">{translateUI("ui.c004de14d480da1a", undefined, "Cancel & refund")}</Text>
        </Pressable>
      </View>
    </View>
  ) : null;

  return (
    <View className="flex-1 bg-[#F1F2F4]">
      {/* Dark (black) status-bar icons on both iOS and Android — the screen's
          light grey background needs them, overriding the app-global
          style="light". expo-status-bar drives Android too, so this is not
          iOS-only. */}
      {isFocused && <StatusBar style="dark" />}
      <View className="flex-row items-center bg-[#F1F2F4] px-4 pb-2 pt-safe-offset-2">
        <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.6aadac2f2b7a6b8e", undefined, "Go back")} onPress={() => navigation.goBack()} hitSlop={12} className="h-11 w-11 items-center justify-center rounded-full bg-white">
          <IconlyArrowLeft size={22} color={colors.ink} />
        </Pressable>
        <Text className={`${PAGE_TITLE_CLASS_NAME} flex-1 text-center text-ink`}>{translateUI("ui.73a75653065cfd73", undefined, "Track Order")}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.36bc7f9b965c8fd3", undefined, "Order options")} onPress={() => setMenuOpen(true)} hitSlop={12} className="h-11 w-11 items-center justify-center rounded-full bg-white">
          <AppIcon icon={EllipsisVerticalIcon} size={22} color={colors.ink} />
        </Pressable>
      </View>

      {tracking.state === 'stale' ? <TrackingFeedback state="stale" retry={() => void tracking.refetch()} busy={tracking.fetching} updatedAt={tracking.updatedAt} /> : null}
      {['loading', 'connection-error', 'request-error', 'unavailable'].includes(tracking.state) ? (
        <TrackingFeedback state={tracking.state} retry={() => void tracking.refetch()} busy={tracking.fetching} />
      ) : isTrip ? (
        (() => {
          const leg = representativeLeg(legs);
          // Preview and expanded summary include every store leg's
          // ordered items; billing uses the trip's combined totals.
          const combinedOrder: ApiOrder = { ...leg, order_items: legs.filter((l) => !l.leg_declined_at).flatMap((l) => l.order_items) };

          return (
            <ScrollView className="flex-1" contentContainerClassName="items-center gap-3 px-5 pb-8 pt-4">
              {delayPrompt}
              <OrderInfoCard
                order={leg}
                hideRefund
                onContactSupport={() => navigation.navigate('Support', { target: { orderId, isTrip: true }, category: 'payment' })}
              />
              <MeatOrderNotes legs={legs} total={trip?.total} removedAmount={trip?.removed_amount} />
              <TripCancellationResult result={cancellationDetails} refund={trip?.cancellation_refund} />

              {liveMap}
              <DeliveryRiderCard order={leg} />
              <DeliveryDetailsSection address={trip!.addresses} />
              <OrderSummarySection key={trip!.id} items={combinedOrder.order_items} orderNumbers={legs.map((l) => l.order_number)} placedAt={leg.placed_at} onViewSummary={() => navigation.navigate('OrderSummary', { orderId, isTrip: true })} />

              {legs.filter((l) => !l.leg_declined_at).every((l) => l.status === 'delivered') ? <ThanksNote /> : <Text className="mt-4 text-center text-sm font-medium text-gray-500">
                {legs.some((l) => l.status === 'failed')
                  ? translateUI("ui.8acf3c5b8c01c262", undefined, "Part of this trip couldn't be delivered — see the details above.")
                  : legs.every((l) => l.status === 'cancelled')
                    ? translateUI("ui.trip_cancelled_footer", undefined, "This trip has been cancelled — see the refund details above.")
                    : translateUI("ui.8d2c08a4b0b11652", undefined, "We'll keep this updated as your trip moves along.")}
              </Text>}
            </ScrollView>
          );
        })()
      ) : (
        <ScrollView className="flex-1" contentContainerClassName="items-center gap-3 px-5 pb-8 pt-4">
          {delayPrompt}
          {!order!.trip_id && <MeatOrderNotes legs={[order!]} />}
          {/* On the way with a rider: the map, then the rider card (minutes,
              call), which replaces the status card. Delivered
              by a rider: the delivered card (time taken, rating, call). Every other
              state keeps the status card above the map and the plain rider card. */}
          {order!.status === 'out_for_delivery' && order!.riders ? <>
            {liveMap}
            <OnTheWayCard order={order!} />
          </> : order!.status === 'delivered' && order!.riders ? (
            <DeliveredCard order={order!} />
          ) : <>
            <OrderInfoCard
              order={order!}
              onViewRefund={() =>
                navigation.navigate('RefundDetail', {
                  kind: order!.trip_id ? 'trip' : 'order',
                  refundId: order!.trip_id ?? order!.id,
                })
              }
              onContactSupport={() =>
                navigation.navigate('Support', {
                  target: { orderId, isTrip: false },
                  category: 'payment',
                })
              }
            />
            {liveMap}
            <DeliveryRiderCard order={order!} />
          </>}

          <DeliveryDetailsSection address={order!.addresses} />
          <OrderSummarySection key={order!.id} items={order!.order_items} orderNumbers={[order!.order_number]} placedAt={order!.placed_at} onViewSummary={() => navigation.navigate('OrderSummary', { orderId })} />

          {order!.status === 'delivered' ? <ThanksNote /> : <Text className="mt-4 text-center text-[13.5px] font-medium text-gray-500">
            {order!.status === 'failed'
              ? translateUI("ui.5c11bd661c8f400a", undefined, "This order couldn't be delivered — see the details above.")
              : order!.status === 'cancelled'
                ? order!.provider_payment_id && order!.refund_status !== 'completed'
                  ? translateUI("ui.cancelled_refund_footer", undefined, "We’ll notify you once your refund updates.")
                  : translateUI("ui.cancelled_order_footer", undefined, "This order is closed.")
                : translateUI("ui.efaac6b6d7534e4d", undefined, "We'll keep this updated as your order moves along.")}
          </Text>}
        </ScrollView>
      )}
      {(isTrip ? legs.length > 0 && legs.every((l) => l.status === 'delivered') : order?.status === 'delivered')
        ? <DeliveredFooter items={isTrip ? legs.flatMap((l) => l.order_items) : order!.order_items} onDone={() => navigation.navigate('Cart', {})} /> : null}

      {/* Anchored dropdown off the header 3-dot: Cancel (only while the
          order/trip is still cancellable) + Support. Overlay tap dismisses;
          taps on the items fire their own handler, not the overlay. */}
      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <Pressable className="flex-1" onPress={() => setMenuOpen(false)}>
          <View style={{ position: 'absolute', top: insets.top + 52, right: 16 }} className="min-w-[190px] overflow-hidden rounded-2xl bg-white py-1.5 shadow-xl shadow-black/20">
            {canCancel ? (
              <Pressable onPress={() => { setMenuOpen(false); setIsCancelModalOpen(true); }} className="flex-row items-center gap-3 px-4 py-3 active:bg-gray-50">
                <AppIcon icon={Cancel01Icon} size={18} color={colors.danger} />
                <Text className="text-[15px] font-semibold text-danger">{translateUI("ui.90af6b9ebcc2b209", undefined, "Cancel order")}</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => { setMenuOpen(false); navigation.navigate('Support', { target: { orderId, isTrip }, category: 'delivery' }); }} className="flex-row items-center gap-3 px-4 py-3 active:bg-gray-50">
              <AppIcon icon={CustomerService01Icon} size={18} color={colors.ink} />
              <Text className="text-[15px] font-semibold text-ink">{translateUI("ui.be91940b79f46910", undefined, "Support")}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {order || trip ? (
        <CancelOrderModal
          visible={isCancelModalOpen}
          onDismiss={() => { if (!cancelMutation.isPending) setIsCancelModalOpen(false); }}
          onConfirm={(reason) => cancelMutation.mutate(reason)}
          confirming={cancelMutation.isPending}
        />
      ) : null}
    </View>
  );
}

export function TrackOrderScreen(props: Props) {
  useLanguageRender();
  // The first order is when status alerts start to matter, so ask for push
  // permission here. iOS only shows its prompt once; later visits are no-ops.
  useEffect(() => { void registerNotifications(true).catch(() => { }); }, []);
 return <TrackingDetails key={`${props.route.params.isTrip ? 'trip' : 'order'}:${props.route.params.orderId}`} {...props} />;
}
