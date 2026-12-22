// The order alert: a bottom sheet for one open dispatch offer (or a whole
// multi-store trip — accepting one order accepts the trip).
//   pill     — "Collect N orders", hanging over the sheet's top edge
//   header   — blue band: ORDER ID + number, Gloceries wordmark, countdown
//   pick up  — where to collect: one store, or the full route — every store
//              in the recommended order, then the customer (the shortest
//              whole ride, pickupOrder.ts)
//   action   — slide to accept
// Accept/expiry logic lives in useOfferDecision; this file is layout. The
// sheet closes on its own when the offer window runs out (the offer stays in
// Home's list while it is still open).

import { useEffect } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { House, Store } from 'lucide-react-native';
import type { AcceptDispatchOfferResult, DispatchOffer } from '../../api/dispatch';
import { usePackingLabel } from '../../hooks/usePackingLabel';
import { colors } from '../../theme/tokens';
import { distanceKm } from '../../utils/geo';
import { SlideButton } from '../../components/SlideButton';
import { useOfferCountdown } from './useOfferCountdown';
import { useOfferDecision } from './useOfferDecision';

const DEFAULT_WINDOW_S = 45;

interface Props {
  // The offer that raised the alert — its id is what gets accepted.
  offer: DispatchOffer;
  // Every store to collect from, already in pickup order (just [offer] for a
  // single-store order).
  stops: DispatchOffer[];
  onAccept: (orderId: string) => Promise<AcceptDispatchOfferResult>;
  onClose: () => void;
}

function km(value: number) {
  return `${value.toFixed(1)} km`;
}

// Distance shown under each stop: from the rider for the first, from the
// previous store after that (the rider's own position when coords are missing).
function legLabel(stops: DispatchOffer[], i: number) {
  const stop = stops[i]!;
  const prev = i > 0 ? stops[i - 1]!.storeCoords : null;
  if (prev && stop.storeCoords) return `${km(distanceKm(prev, stop.storeCoords))} from previous store`;
  return `${km(stop.pickupKm)} from you`;
}

function PackingNote({ readyAt }: { readyAt: number | null }) {
  const text = usePackingLabel(readyAt);
  return <Text className="mt-1 text-[13px] font-semibold text-[#B45309]">{text}</Text>;
}

function SingleStop({ stop }: { stop: DispatchOffer }) {
  return (
    <View className="flex-row gap-3">
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-[#F1F2F4]">
        <Store size={20} color={colors.ink} strokeWidth={2} />
      </View>
      <View className="flex-1">
        <View className="flex-row items-center gap-2">
          <View className="rounded-md bg-ink px-2 py-0.5">
            <Text className="text-[11px] font-semibold text-white">Pick up</Text>
          </View>
          <Text className="text-[12px] font-semibold text-ink/50">{km(stop.pickupKm)} from you</Text>
        </View>
        <Text className="mt-1.5 text-[18px] font-bold text-ink" numberOfLines={1}>{stop.storeName}</Text>
        {stop.storeAddress ? (
          <Text className="mt-0.5 text-[14px] font-medium leading-[20px] text-ink/60" numberOfLines={3}>{stop.storeAddress}</Text>
        ) : null}
        {stop.packing ? <PackingNote readyAt={stop.readyAt} /> : null}
      </View>
    </View>
  );
}

function StopList({ stops }: { stops: DispatchOffer[] }) {
  return (
    <View>
      <View className="mb-3 flex-row items-center gap-2">
        <View className="rounded-md bg-ink px-2 py-0.5">
          <Text className="text-[11px] font-semibold text-white">Pick up</Text>
        </View>
        <Text className="text-[13px] font-semibold text-ink/55">{stops.length} stores · shortest route</Text>
      </View>
      {stops.map((stop, i) => (
          <View key={stop.orderId} className="flex-row gap-3">
            {/* Numbered marker joined to the next stop by a line. */}
            <View className="items-center">
              <View className="h-7 w-7 items-center justify-center rounded-full" style={{ backgroundColor: colors.primary }}>
                <Text className="text-[13px] font-bold text-white">{i + 1}</Text>
              </View>
              <View className="w-0.5 flex-1 bg-[#D6E2FF]" />
            </View>
            <View className="flex-1 pb-4">
              <Text className="text-[12px] font-semibold uppercase tracking-wide" style={{ color: colors.primary }}>
                {i === 0 ? 'Pick up first' : 'Then'}
              </Text>
              <Text className="mt-0.5 text-[16px] font-bold text-ink" numberOfLines={1}>{stop.storeName}</Text>
              {stop.storeAddress ? (
                <Text className="mt-0.5 text-[14px] font-medium leading-[19px] text-ink/60" numberOfLines={2}>{stop.storeAddress}</Text>
              ) : null}
              <Text className="mt-0.5 text-[12px] font-semibold text-ink/45">{legLabel(stops, i)}</Text>
              {stop.packing ? <PackingNote readyAt={stop.readyAt} /> : null}
            </View>
          </View>
      ))}
      <CustomerStop stops={stops} />
    </View>
  );
}

// Last stop of the route: the customer (approximate area until accepted).
function CustomerStop({ stops }: { stops: DispatchOffer[] }) {
  const last = stops[stops.length - 1]!;
  const fromLast = last.storeCoords && last.dropCoords ? distanceKm(last.storeCoords, last.dropCoords) : null;
  return (
    <View className="flex-row gap-3">
      <View className="h-7 w-7 items-center justify-center rounded-full bg-ink">
        <House size={14} color="#FFFFFF" strokeWidth={2.4} />
      </View>
      <View className="flex-1">
        <Text className="text-[12px] font-semibold uppercase tracking-wide text-ink/55">Then deliver to</Text>
        <Text className="mt-0.5 text-[16px] font-bold text-ink" numberOfLines={1}>{last.dropLabel}</Text>
        {fromLast != null ? (
          <Text className="mt-0.5 text-[12px] font-semibold text-ink/45">{km(fromLast)} from the last store</Text>
        ) : null}
      </View>
    </View>
  );
}

export function OrderAlertSheet({ offer, stops, onAccept, onClose }: Props) {
  const { state, handleAccept, handleDecline } = useOfferDecision(offer.orderId, onAccept, onClose);
  const windowSeconds = offer.windowSeconds ?? DEFAULT_WINDOW_S;
  const { secondsLeft, fraction, expired } = useOfferCountdown(offer.expiresAt, windowSeconds);
  const taken = state === 'taken';
  const blocked = stops.some((s) => s.cashLimitBlocked);

  // Time's up: close this sheet. The offer stays in Home's list while the
  // server still returns it.
  useEffect(() => {
    if (expired && state === 'idle') handleDecline();
  }, [expired, state, handleDecline]);

  return (
    <Modal visible transparent animationType="slide" statusBarTranslucent onRequestClose={handleDecline}>
      <View className="flex-1 justify-end bg-black/50">
        {/* Pill hanging over the sheet's top edge. */}
        <View className="z-10 -mb-4 items-center">
          <View className="rounded-full border-2 bg-white px-5 py-1.5" style={{ borderColor: colors.primary }}>
            <Text className="text-[14px] font-semibold" style={{ color: colors.primary }}>
              Collect {stops.length} {stops.length === 1 ? 'order' : 'orders'}
            </Text>
          </View>
        </View>

        <View className="overflow-hidden rounded-t-[24px] bg-white pb-safe-offset-4">
          {/* Blue header band. */}
          <View style={{ backgroundColor: colors.primary }}>
            <View className="flex-row items-end justify-between px-5 pb-4 pt-7">
              <View>
                <Text className="text-[12px] font-semibold uppercase tracking-wider text-white/70">Order ID</Text>
                <Text className="mt-0.5 text-[24px] font-bold text-white" style={{ fontVariant: ['tabular-nums'] }}>
                  {offer.orderNumber}
                </Text>
              </View>
              <View className="items-end">
                <Text className="text-[22px] font-extrabold tracking-tight text-white">gloceries</Text>
                <Text className="mt-0.5 text-[12px] font-semibold text-white/80" style={{ fontVariant: ['tabular-nums'] }}>
                  {taken ? 'Closed' : `${secondsLeft}s left`}
                </Text>
              </View>
            </View>
            {/* Countdown bar — drains as the offer window runs out. */}
            <View className="h-1 bg-white/25">
              <View className="h-full bg-white" style={{ width: `${taken ? 0 : fraction * 100}%` }} />
            </View>
          </View>

          {/* Pick up */}
          <View className="px-5 py-4">
            {stops.length > 1 ? <StopList stops={stops} /> : <SingleStop stop={stops[0] ?? offer} />}
          </View>

          {blocked ? (
            <Text className="mx-5 mb-2 text-[13px] font-semibold text-danger">
              You’re holding too much cash. Deposit it to accept cash orders.
            </Text>
          ) : null}

          {/* Action */}
          <View className="px-5 pt-1">
            {taken ? (
              <View className="items-center gap-3">
                <Text className="text-[15px] font-semibold text-ink/60">Someone else got there first</Text>
                <Pressable onPress={onClose} className="h-12 w-full items-center justify-center rounded-full bg-[#F1F2F4]">
                  <Text className="text-[15px] font-semibold text-ink">Close</Text>
                </Pressable>
              </View>
            ) : (
              <SlideButton
                label="Accept order"
                busy={state === 'accepting'}
                disabled={blocked}
                onSlide={() => void handleAccept()}
              />
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}
