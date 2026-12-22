// The drop screen — the whole drop leg, from the moment every store is
// collected (Blinkit-style), full screen instead of the map:
//   header    — "Drop order", SOS and Help
//   order id  — big order number + Gloceries badge
//   payment   — "Paid online ✓", or cash on delivery: the amount to collect;
//               at the door, a "I've collected ₹X" tick the rider must give
//               before the slide unlocks (the whole trip's cash, once)
//   order     — every item of the trip: photo, quantity, name, pack size
//   customer  — name, address, landmark, note; Call and Map (Google Maps)
//   action    — on the way: blue "Arrived at customer"
//               at the door: green "Order delivered"
// Layout plus the cash tick; TripScreen owns what the slide does.

import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Banknote, ChevronDown, ChevronLeft, ChevronUp, CircleCheck, CircleHelp, Navigation, Package, Phone, ShoppingBag, Siren, Square, SquareCheck, UserRound,
} from 'lucide-react-native';
import type { RiderOrder } from '../../../data/mockOrders';
import { AppImage } from '../../../components/AppImage';
import { formatCash } from '../../../components/CollectCashBanner';
import { SlideButton } from '../../../components/SlideButton';
import { colors } from '../../../theme/tokens';

const DIVIDER = '#F1F2F4';

interface Props {
  // Every live order of the trip (one for a single-store order); legs[0] leads.
  legs: RiderOrder[];
  // false: still on the way (slide = Arrived at customer); true: at the door.
  atDoor: boolean;
  busy: boolean;
  attempt: number;
  onSlide: () => void;
  onCall: () => void;
  onMap: () => void;
  onBack: () => void;
  onHelp: () => void;
  onSos: () => void;
}

function Section({ children, last = false }: { children: React.ReactNode; last?: boolean }) {
  return (
    <View className="bg-white px-5 py-4" style={last ? undefined : { borderBottomWidth: 8, borderBottomColor: DIVIDER }}>
      {children}
    </View>
  );
}

function HeaderIcon({ label, onPress, children, tint }: { label: string; onPress: () => void; children: React.ReactNode; tint?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      className="h-10 w-10 items-center justify-center rounded-full"
      style={({ pressed }) => ({ backgroundColor: tint ?? '#F1F2F4', opacity: pressed ? 0.7 : 1 })}
    >
      {children}
    </Pressable>
  );
}

function Payment({ lead, atDoor, collected, onToggle }: { lead: RiderOrder; atDoor: boolean; collected: boolean; onToggle: () => void }) {
  if (lead.paymentMethod !== 'cod' || lead.cashToCollect <= 0) {
    return (
      <View className="flex-row items-center gap-3">
        <CircleCheck size={24} color="#16A34A" strokeWidth={2.4} />
        <View>
          <Text className="text-[17px] font-bold text-ink">Paid online</Text>
          <Text className="text-[13px] font-medium text-ink/55">Nothing to collect · Order {lead.orderNumber}</Text>
        </View>
      </View>
    );
  }
  const amount = `₹${formatCash(lead.cashToCollect)}`;
  const Tick = collected ? SquareCheck : Square;
  return (
    <View className="overflow-hidden rounded-2xl border-2" style={{ borderColor: collected ? '#16A34A' : '#F59E0B' }}>
      <View className="flex-row items-center gap-3 px-4 py-3.5" style={{ backgroundColor: collected ? '#ECFDF3' : '#FFF7E6' }}>
        <View className="h-11 w-11 items-center justify-center rounded-xl bg-white">
          <Banknote size={24} color={collected ? '#16A34A' : '#B45309'} strokeWidth={2} />
        </View>
        <View className="flex-1">
          <Text className="text-[13px] font-semibold uppercase tracking-wide text-ink/55">
            {atDoor ? 'Cash on delivery · collect' : 'Cash on delivery · collect at the door'}
          </Text>
          <Text className="text-[28px] font-extrabold text-ink" style={{ fontVariant: ['tabular-nums'] }}>{amount}</Text>
        </View>
      </View>
      {/* The tick only once at the door — it's what unlocks "Order delivered". */}
      {atDoor ? (
        <Pressable
          onPress={onToggle}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: collected }}
          className="flex-row items-center gap-2.5 bg-white px-4 py-3"
        >
          <Tick size={22} color={collected ? '#16A34A' : colors.ink} strokeWidth={2.2} />
          <Text className="flex-1 text-[15px] font-semibold text-ink">I’ve collected {amount} in cash</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function DropOrderView({ legs, atDoor, busy, attempt, onSlide, onCall, onMap, onBack, onHelp, onSos }: Props) {
  const insets = useSafeAreaInsets();
  const lead = legs[0]!;
  const [collected, setCollected] = useState(false);
  const [customerOpen, setCustomerOpen] = useState(true);
  const items = legs.flatMap((o) => o.items);
  const itemCount = legs.reduce((n, o) => n + o.itemCount, 0);
  const isCod = lead.paymentMethod === 'cod' && lead.cashToCollect > 0;
  const Chevron = customerOpen ? ChevronUp : ChevronDown;

  return (
    <View className="flex-1" style={{ backgroundColor: DIVIDER }}>
      {/* Header */}
      <View className="flex-row items-center bg-white px-4 pb-3" style={{ paddingTop: insets.top + 8 }}>
        <Pressable onPress={onBack} hitSlop={8} accessibilityLabel="Back to home" className="flex-row items-center gap-1">
          <ChevronLeft size={24} color={colors.ink} strokeWidth={2.2} />
          <Text className="text-[18px] font-bold text-ink">Drop order</Text>
        </Pressable>
        <View className="ml-auto flex-row gap-2.5">
          <HeaderIcon label="Emergency SOS" onPress={onSos} tint="#FDEDE7">
            <Siren size={19} color="#E8541E" strokeWidth={2} />
          </HeaderIcon>
          <HeaderIcon label="Help" onPress={onHelp}>
            <CircleHelp size={19} color={colors.ink} strokeWidth={2} />
          </HeaderIcon>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 140 }} showsVerticalScrollIndicator={false}>
        {/* Order id */}
        <Section>
          <View className="items-center py-2">
            <Text className="text-[13px] font-semibold uppercase tracking-[2px] text-ink/50">Order ID</Text>
            <Text className="mt-1 text-[30px] font-extrabold tracking-tight text-ink" style={{ fontVariant: ['tabular-nums'] }}>
              {lead.orderNumber}
            </Text>
            {legs.length > 1 ? (
              <Text className="text-[13px] font-semibold text-ink/50">+ {legs.length - 1} more {legs.length === 2 ? 'order' : 'orders'} in this trip</Text>
            ) : null}
            <View className="mt-2.5 rounded-lg px-3 py-1" style={{ backgroundColor: colors.primary }}>
              <Text className="text-[15px] font-extrabold tracking-tight text-white">gloceries</Text>
            </View>
          </View>
        </Section>

        {/* Payment */}
        <Section>
          <Payment lead={lead} atDoor={atDoor} collected={collected} onToggle={() => setCollected((v) => !v)} />
        </Section>

        {/* Order details */}
        <Section>
          <View className="flex-row items-center gap-3">
            <ShoppingBag size={22} color={colors.ink} strokeWidth={2} />
            <View>
              <Text className="text-[17px] font-bold text-ink">Order details</Text>
              <Text className="text-[13px] font-medium text-ink/55">{itemCount} {itemCount === 1 ? 'item' : 'items'}</Text>
            </View>
          </View>
          <View className="mt-3.5 gap-3">
            {items.map((item, i) => (
              <View key={`${item.name}-${i}`} className="flex-row items-center gap-3">
                <View className="h-12 w-12 items-center justify-center overflow-hidden rounded-xl border border-[#EEF0F2] bg-[#F6F7F9]">
                  {item.imageUrl ? (
                    <AppImage source={{ uri: item.imageUrl }} className="h-full w-full" resizeMode="contain" />
                  ) : (
                    <Package size={20} color={`${colors.ink}66`} strokeWidth={1.8} />
                  )}
                </View>
                <Text className="w-9 text-[15px] font-bold text-ink" style={{ fontVariant: ['tabular-nums'] }}>{item.quantity}×</Text>
                <View className="flex-1">
                  <Text className="text-[15px] font-semibold text-ink" numberOfLines={2}>{item.name}</Text>
                  {item.unit ? <Text className="text-[13px] font-medium text-ink/50">{item.unit}</Text> : null}
                </View>
              </View>
            ))}
          </View>
        </Section>

        {/* Customer */}
        <Section last>
          <Pressable onPress={() => setCustomerOpen((v) => !v)} className="flex-row items-center gap-3" hitSlop={6}>
            <UserRound size={22} color={colors.ink} strokeWidth={2} />
            <Text className="flex-1 text-[17px] font-bold text-ink">Customer details</Text>
            <Chevron size={20} color={colors.ink} strokeWidth={2} />
          </Pressable>
          {customerOpen ? (
            <View className="mt-3">
              <Text className="text-[17px] font-bold text-ink">{lead.customerName}</Text>
              <Text className="mt-1 text-[14px] font-medium leading-[20px] text-ink/60">{lead.customerAddress}</Text>
              {lead.landmark ? <Text className="mt-1 text-[13px] font-medium text-ink/50">Landmark: {lead.landmark}</Text> : null}
              {lead.deliveryNote ? <Text className="mt-1 text-[13px] font-semibold text-[#B45309]">Note: {lead.deliveryNote}</Text> : null}
            </View>
          ) : null}
          <View className="mt-4 flex-row gap-3">
            <Pressable
              onPress={onCall}
              accessibilityRole="button"
              className="h-14 flex-1 flex-row items-center justify-center gap-2 rounded-2xl border-[1.5px] border-ink bg-white"
              style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
            >
              <Phone size={20} color={colors.ink} strokeWidth={2.2} />
              <Text className="text-[16px] font-bold text-ink">Call</Text>
            </Pressable>
            <Pressable
              onPress={onMap}
              accessibilityRole="button"
              className="h-14 flex-1 flex-row items-center justify-center gap-2 rounded-2xl bg-ink"
              style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
            >
              <Navigation size={20} color="#FFFFFF" strokeWidth={2.2} />
              <Text className="text-[16px] font-bold text-white">Map</Text>
            </Pressable>
          </View>
        </Section>
      </ScrollView>

      {/* Action — locked until cash is collected on COD. */}
      <View className="absolute inset-x-0 bottom-0 bg-white px-4 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 12), borderTopWidth: 1, borderTopColor: DIVIDER }}>
        {atDoor && isCod && !collected ? (
          <Text className="mb-2 text-center text-[13px] font-semibold text-[#B45309]">Collect the cash and tick the box to finish</Text>
        ) : null}
        <SlideButton
          key={`${atDoor ? 'delivered' : 'arrived'}-${lead.id}-${attempt}`}
          label={atDoor ? 'Order delivered' : 'Arrived at customer'}
          tone={atDoor ? 'success' : 'primary'}
          busy={busy}
          disabled={atDoor && isCod && !collected}
          onSlide={onSlide}
        />
      </View>
    </View>
  );
}
