// The bottom card of the trip screen: who/where for the current step, Call +
// Navigate, the step's extra info (items at the store, cash at the door) and
// the one slide button. Layout only — TripScreen decides the step and what
// the slide does.

import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { ChevronDown, ChevronUp, Navigation, Package, Phone, X } from 'lucide-react-native';
import type { RiderOrder } from '../../../data/mockOrders';
import { isStoreStep, stepOrder, type ActiveTripStep } from '../../../features/trip/tripStep';
import { AppImage } from '../../../components/AppImage';
import { CollectCashBanner } from '../../../components/CollectCashBanner';
import { SlideButton } from '../../../components/SlideButton';
import { usePackingLabel } from '../../../hooks/usePackingLabel';
import { colors, shadow } from '../../../theme/tokens';

const SLIDE_LABEL: Record<ActiveTripStep['kind'], string> = {
  to_store: 'Arrived at store',
  at_store: 'Picked up',
  to_customer: 'Arrived at customer',
  at_customer: 'Delivered',
};

interface Props {
  step: ActiveTripStep;
  // "Shetty Medicals → Customer" — the rest of the route (store steps only).
  nextUp: string | null;
  // Other shops of the trip still packing; pickup waits for them too.
  otherPacking: string[];
  busy: boolean;
  // Bumped after a failed slide so the knob resets.
  attempt: number;
  onSlide: () => void;
  onCall: () => void;
  onNavigate: () => void;
}

// Box tile: tinted icon badge over the label, light border — Call / Navigate.
function ActionTile({ label, hint, tint, icon, onPress }: { label: string; hint: string; tint: string; icon: React.ReactNode; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="flex-1 flex-row items-center gap-3 rounded-2xl border border-[#E6E8EC] bg-white px-3.5 py-3.5"
      style={({ pressed }) => ({ backgroundColor: pressed ? '#F6F7F9' : '#FFFFFF' })}
    >
      <View className="h-11 w-11 items-center justify-center rounded-xl" style={{ backgroundColor: tint }}>
        {icon}
      </View>
      <View className="flex-1">
        <Text className="text-[16px] font-bold text-ink">{label}</Text>
        <Text className="text-[12px] font-medium text-ink/50" numberOfLines={1}>{hint}</Text>
      </View>
    </Pressable>
  );
}

const ITEMS_PREVIEW = 3;

type Item = RiderOrder['items'][number];

// Tapping an item with a photo: the photo alone, full screen, and a close
// button — nothing else.
function ItemPhoto({ uri, onClose }: { uri: string; onClose: () => void }) {
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center bg-black/90 px-6">
        <AppImage source={{ uri }} className="aspect-square w-full" resizeMode="contain" />
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close photo"
          hitSlop={12}
          className="absolute right-5 top-safe-offset-4 h-11 w-11 items-center justify-center rounded-full bg-white/15"
        >
          <X size={24} color="#FFFFFF" strokeWidth={2.4} />
        </Pressable>
      </View>
    </Modal>
  );
}

// One line of the order: product photo (or a package placeholder), name with
// the pack size, and how many to collect. Tap to see the photo large.
function ItemRow({ item, onOpen }: { item: Item; onOpen: (uri: string) => void }) {
  const uri = item.imageUrl;
  return (
    <Pressable
      onPress={uri ? () => onOpen(uri) : undefined}
      disabled={!uri}
      accessibilityRole={uri ? 'button' : undefined}
      accessibilityLabel={uri ? `View photo of ${item.name}` : undefined}
      className="flex-row items-center gap-3"
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      <View className="h-12 w-12 items-center justify-center overflow-hidden rounded-xl border border-[#EEF0F2] bg-[#F6F7F9]">
        {item.imageUrl ? (
          <AppImage source={{ uri: item.imageUrl }} className="h-full w-full" resizeMode="contain" />
        ) : (
          <Package size={20} color={`${colors.ink}66`} strokeWidth={1.8} />
        )}
      </View>
      <View className="flex-1">
        <Text className="text-[15px] font-semibold text-ink" numberOfLines={2}>{item.name}</Text>
        {item.unit ? <Text className="text-[13px] font-medium text-ink/50">{item.unit}</Text> : null}
      </View>
      <View className="min-w-[44px] items-center rounded-lg bg-ink px-2 py-1">
        <Text className="text-[14px] font-bold text-white" style={{ fontVariant: ['tabular-nums'] }}>× {item.quantity}</Text>
      </View>
    </Pressable>
  );
}

// What to collect at this store. The first few lines show straight away; a
// long order folds the rest behind "Show all".
function ItemList({ order }: { order: RiderOrder }) {
  const [showAll, setShowAll] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const extra = order.items.length - ITEMS_PREVIEW;
  const shown = showAll ? order.items : order.items.slice(0, ITEMS_PREVIEW);
  const Chevron = showAll ? ChevronUp : ChevronDown;
  return (
    <View className="rounded-2xl border border-[#E6E8EC] px-4 py-3.5">
      <Text className="text-[13px] font-semibold uppercase tracking-wide text-ink/45">
        Items to collect · {order.itemCount}
      </Text>
      <ScrollView className="mt-3" style={{ maxHeight: 248 }} contentContainerClassName="gap-3" showsVerticalScrollIndicator={false}>
        {shown.map((item, i) => (
          <ItemRow key={`${item.name}-${i}`} item={item} onOpen={setPhoto} />
        ))}
      </ScrollView>
      {extra > 0 ? (
        <Pressable onPress={() => setShowAll((v) => !v)} hitSlop={8} className="mt-3 flex-row items-center gap-1 self-start">
          <Text className="text-[14px] font-semibold" style={{ color: colors.primary }}>
            {showAll ? 'Show less' : `Show all ${order.items.length} items`}
          </Text>
          <Chevron size={16} color={colors.primary} strokeWidth={2.2} />
        </Pressable>
      ) : null}
      {photo ? <ItemPhoto uri={photo} onClose={() => setPhoto(null)} /> : null}
    </View>
  );
}

export function TripStepCard({ step, nextUp, otherPacking, busy, attempt, onSlide, onCall, onNavigate }: Props) {
  const atStore = isStoreStep(step);
  const order = stepOrder(step);
  const packingText = usePackingLabel(atStore && order.packing ? (order.readyAt ?? null) : null);
  const waitingForStore = step.kind === 'at_store' && !!order.packing;
  const waitingForOthers = step.kind === 'at_store' && otherPacking.length > 0;

  const tag = isStoreStep(step)
    ? `${step.stops > 1 ? `Stop ${step.stop} of ${step.stops} · ` : ''}Pick up`
    : 'Drop';
  const name = atStore ? order.storeName : order.customerName;
  const address = atStore ? order.storeAddress : order.customerAddress;

  return (
    <View className="rounded-t-[28px] bg-white px-5 pb-safe-offset-6 pt-3" style={shadow.sheet}>
      {/* Grab handle — reads as a sheet over the map. */}
      <View className="mb-4 h-1 w-10 self-center rounded-full bg-ink/15" />
      <View className="self-start rounded-md bg-ink px-2 py-0.5">
        <Text className="text-[12px] font-semibold text-white">{tag}</Text>
      </View>
      <Text className="mt-2.5 text-[22px] font-bold text-ink" numberOfLines={1}>{name}</Text>
      {address ? <Text className="mt-1 text-[15px] font-medium leading-[21px] text-ink/60" numberOfLines={2}>{address}</Text> : null}
      {nextUp ? (
        <Text className="mt-1.5 text-[13px] font-semibold" style={{ color: colors.primary }} numberOfLines={1}>
          Next: {nextUp}
        </Text>
      ) : null}
      {!atStore && order.landmark ? (
        <Text className="mt-0.5 text-[13px] font-medium text-ink/50" numberOfLines={1}>Landmark: {order.landmark}</Text>
      ) : null}
      {!atStore && order.deliveryNote ? (
        <Text className="mt-0.5 text-[13px] font-semibold text-[#B45309]" numberOfLines={2}>Note: {order.deliveryNote}</Text>
      ) : null}

      <View className="mt-5 flex-row gap-3">
        <ActionTile
          label="Call"
          hint={atStore ? 'Store' : 'Customer'}
          tint="#F1F2F4"
          icon={<Phone size={20} color={colors.ink} strokeWidth={2.2} />}
          onPress={onCall}
        />
        <ActionTile
          label="Navigate"
          hint="Google Maps"
          tint="#F1F2F4"
          icon={<Navigation size={20} color={colors.ink} strokeWidth={2.2} />}
          onPress={onNavigate}
        />
      </View>

      {step.kind === 'at_store' ? (
        <View className="mt-4">
          <ItemList order={order} />
        </View>
      ) : null}
      {waitingForStore && packingText ? (
        <Text className="mt-3 text-[13px] font-semibold text-[#B45309]">{packingText} — slide once it’s handed over.</Text>
      ) : waitingForOthers ? (
        <Text className="mt-3 text-[13px] font-semibold text-[#B45309]">
          Waiting for {otherPacking.join(', ')} to finish packing. You can slide when every shop is ready.
        </Text>
      ) : null}
      {step.kind === 'at_customer' ? (
        <View className="mt-4">
          <CollectCashBanner paymentMethod={order.paymentMethod} cashToCollect={order.cashToCollect} />
        </View>
      ) : null}

      <View className="mt-6">
        <SlideButton
          key={`${step.kind}-${order.id}-${attempt}`}
          label={SLIDE_LABEL[step.kind]}
          busy={busy}
          disabled={waitingForStore || waitingForOthers}
          onSlide={onSlide}
        />
      </View>
    </View>
  );
}
