// Porter-style trip screen — the whole delivery happens here, in place:
// full-screen map (destination = the current store, then the customer), a
// Pickup/Drop stepper, and one bottom card whose slide button walks the steps
// tripStep() returns (features/trip/tripStep.ts):
//   Arrived at store → Picked up → (next store…) → Arrived at customer
// Once every store is collected the map gives way to the Drop order screen
// (DropOrderView) for the whole drop leg: payment (paid online, or the cash
// to collect — ticked off at the door), items, customer, then "Arrived at
// customer" and "Order delivered" —
// then a short "Trip complete" and back to Home. No OTP (the backend completes
// on the slide since migration 20261204130000). Cancel / Can't deliver /
// support sit behind the ⋮ Help button, out of the main path.

import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ArrowLeft, EllipsisVertical } from 'lucide-react-native';
import type { Coordinates, RiderOrder } from '../../data/mockOrders';
import { isStoreStep, orderTripLegs, otherStoresPacking, stepOrder, tripLegs, tripStep } from '../../features/trip/tripStep';
import { openNavigation } from '../../location/openNavigation';
import type { AppStackParamList } from '../../navigation/types';
import { useRiderOrdersStore } from '../../store/useRiderOrdersStore';
import { colors, shadow } from '../../theme/tokens';
import { CancelOrderModal } from '../orders/components/CancelOrderModal';
import { DeliveryFailureModal } from '../orders/components/DeliveryFailureModal';
import { DeliveryMapView } from '../orders/components/DeliveryMapView';
import { confirmSos } from '../../features/safety/confirmSos';
import { DropOrderView } from './components/DropOrderView';
import { TripDone } from './components/TripDone';
import { TripStepCard } from './components/TripStepCard';
import { TripStepper } from './components/TripStepper';

type Props = NativeStackScreenProps<AppStackParamList, 'Trip'>;

function call(phone: string | undefined, who: string) {
  if (phone) void Linking.openURL(`tel:${phone}`);
  else Alert.alert('No phone number', `We don't have a number for ${who} on file.`);
}

const errorText = (err: unknown) => (err instanceof Error ? err.message : 'Please try again.');

export function TripScreen({ route, navigation }: Props) {
  const { orderId } = route.params;
  const insets = useSafeAreaInsets();
  const activeOrders = useRiderOrdersStore((s) => s.activeOrders);
  const completedOrders = useRiderOrdersStore((s) => s.completedOrders);
  const advanceOrderStatus = useRiderOrdersStore((s) => s.advanceOrderStatus);
  const cancelOrder = useRiderOrdersStore((s) => s.cancelOrder);
  const failOrder = useRiderOrdersStore((s) => s.failOrder);

  // First GPS fix — fixes the pickup order for the whole trip.
  const [origin, setOrigin] = useState<Coordinates | null>(null);
  // Stores the rider has slid "Arrived at store" for (no server status for
  // it). ponytail: in-memory, so leaving the screen means sliding it again.
  const [arrived, setArrived] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const sending = useRiderOrdersStore((s) => s.pending !== null);
  const discardPending = useRiderOrdersStore((s) => s.discardPending);
  const [attempt, setAttempt] = useState(0);
  const [cancelVisible, setCancelVisible] = useState(false);
  // Bottom card height, so the map frames the route above it.
  const [cardHeight, setCardHeight] = useState(320);
  const [failureVisible, setFailureVisible] = useState(false);

  // A queued step that ends (confirmed or refused) resets the slide knob.
  const [wasSending, setWasSending] = useState(sending);
  if (wasSending !== sending) {
    setWasSending(sending);
    if (!sending) setAttempt((n) => n + 1);
  }

  const legs = useMemo(() => orderTripLegs(tripLegs(activeOrders, orderId), origin), [activeOrders, orderId, origin]);
  const step = tripStep(legs, arrived);

  // Every order id seen in this trip — once they leave activeOrders, this is
  // how the done view finds what was delivered (vs. a trip still loading).
  const [seen, setSeen] = useState<readonly string[]>([]);
  if (legs.some((o) => !seen.includes(o.id))) setSeen([...seen, ...legs.map((o) => o.id).filter((id) => !seen.includes(id))]);

  const goHome = useCallback(() => navigation.navigate('Tabs'), [navigation]);

  // Run one step write; on failure say why and reset the knob.
  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch (err) {
      Alert.alert('Could not update this trip', errorText(err));
      setAttempt((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  if (step.kind === 'done') {
    const delivered = completedOrders.filter((o) => seen.includes(o.id));
    if (delivered.length) {
      // On a trip every leg carries the whole trip's pay, so count it once.
      return <TripDone receipt={delivered[0]!} onClose={goHome} />;
    }
    return (
      <View className="flex-1 items-center justify-center bg-white px-8" style={{ paddingTop: insets.top }}>
        {seen.length ? (
          <Text className="text-center text-[16px] font-semibold text-ink">This trip is no longer active.</Text>
        ) : (
          <>
            {/* Just accepted: the order lands with the next assignments sync. */}
            <ActivityIndicator color={colors.primary} />
            <Text className="mt-3 text-center text-[16px] font-semibold text-ink">Getting your trip ready…</Text>
          </>
        )}
        <Pressable onPress={goHome} className="mt-6 px-6 py-2">
          <Text className="text-[15px] font-semibold text-ink/60">Back to home</Text>
        </Pressable>
      </View>
    );
  }

  const atStore = isStoreStep(step);
  const order: RiderOrder = stepOrder(step);
  const destination = atStore ? order.storeCoords : order.customerCoords;
  // The rest of the route after this store, in the recommended order.
  const nextUp = atStore
    ? [...legs.filter((o) => o.status === 'assigned' && o.id !== order.id).map((o) => o.storeName), 'Customer'].join(' → ')
    : null;

  function onSlide() {
    switch (step.kind) {
      case 'to_store':
        setArrived(new Set([...arrived, step.leg.id]));
        setAttempt((n) => n + 1);
        return;
      case 'at_store':
        void run(() => advanceOrderStatus(step.leg.id));
        return;
      case 'to_customer':
      case 'at_customer':
        void run(() => advanceOrderStatus(step.lead.id));
        return;
    }
  }

  function openHelp() {
    const support = { text: 'Help & support', onPress: () => navigation.navigate('Support') };
    const close = { text: 'Close', style: 'cancel' as const };
    // Nothing else may change the order while a step is still being sent.
    if (sending) {
      const stop = { text: 'Stop sending', style: 'destructive' as const, onPress: discardPending };
      Alert.alert('Still sending', 'Stop only if it keeps failing. You will have to slide again.', [stop, support, close]);
      return;
    }
    if (atStore) {
      Alert.alert('Need help?', undefined, [
        { text: 'Cancel this order', style: 'destructive', onPress: () => setCancelVisible(true) },
        support,
        close,
      ]);
      return;
    }
    // A multi-store trip can't be failed leg by leg yet (backend refuses).
    Alert.alert('Need help?', undefined, order.tripId
      ? [support, close]
      : [{ text: 'Can’t deliver', style: 'destructive', onPress: () => setFailureVisible(true) }, support, close]);
  }

  const callCustomer = () => call(order.customerPhone, 'the customer');

  return (
    <View className="flex-1 bg-ink">
      {!atStore ? (
        // The whole drop leg (on the way, then at the door): the full drop
        // screen — payment, items, customer — no map; Map opens Google Maps.
        <DropOrderView
          legs={legs.filter((o) => o.status === 'picked_up' || o.status === 'arrived_at_customer')}
          atDoor={step.kind === 'at_customer'}
          busy={busy || sending}
          attempt={attempt}
          onSlide={onSlide}
          onCall={callCustomer}
          onMap={() => void openNavigation(order.customerCoords)}
          onBack={goHome}
          onHelp={openHelp}
          onSos={confirmSos}
        />
      ) : (
          <>
          <DeliveryMapView
            key={`${atStore ? 'store' : 'customer'}-${order.id}`}
            orderId={order.id}
            destination={destination}
            destinationKind={atStore ? 'store' : 'customer'}
            edgePadding={{ top: insets.top + 80, right: 56, bottom: cardHeight + 36, left: 56 }}
            onRiderMove={(coords) => setOrigin((o) => o ?? coords)}
          />

          {/* Top bar over the map: back, stepper, help. */}
          <View className="absolute inset-x-0 flex-row items-center justify-between px-4" style={{ top: insets.top + 10 }}>
            <Pressable
              onPress={goHome}
              accessibilityLabel="Back to home"
              className="h-11 w-11 items-center justify-center rounded-full bg-white"
              style={shadow.chip}
            >
              <ArrowLeft size={22} color={colors.ink} strokeWidth={2} />
            </Pressable>
            <TripStepper atDrop={!atStore} />
            <Pressable
              onPress={openHelp}
              accessibilityLabel="Help"
              className="h-11 w-11 items-center justify-center rounded-full bg-white"
              style={shadow.chip}
            >
              <EllipsisVertical size={22} color={colors.ink} strokeWidth={2} />
            </Pressable>
          </View>

          <View className="absolute inset-x-0 bottom-0" onLayout={(e) => setCardHeight(Math.round(e.nativeEvent.layout.height))}>
            <TripStepCard
              step={step}
              nextUp={nextUp}
              otherPacking={otherStoresPacking(legs, order.id)}
              busy={busy || sending}
              attempt={attempt}
              onSlide={onSlide}
              onCall={() => (atStore ? call(order.storePhone, order.storeName) : callCustomer())}
              onNavigate={() => void openNavigation(destination, atStore ? order.storeName : undefined)}
            />
          </View>
          </>
      )}

      {sending && !busy ? (
        <View accessibilityRole="alert" className="absolute inset-x-4 rounded-2xl bg-ink px-4 py-3" style={{ top: insets.top + 64 }}>
          <Text className="text-center text-[15px] font-semibold text-white">Sending… We will keep trying. Keep the app open.</Text>
        </View>
      ) : null}
      <CancelOrderModal
        visible={cancelVisible}
        onCancel={() => setCancelVisible(false)}
        onConfirm={(reason) => {
          setCancelVisible(false);
          void run(async () => {
            await cancelOrder(order.id, reason);
            goHome();
          });
        }}
      />
      <DeliveryFailureModal
        visible={failureVisible}
        onCancel={() => setFailureVisible(false)}
        onConfirm={(reason) => {
          setFailureVisible(false);
          void run(async () => {
            await failOrder(order.id, reason);
            // Still sending: stay here so the rider sees it.
            if (!useRiderOrdersStore.getState().pending) goHome();
          });
        }}
      />
    </View>
  );
}
