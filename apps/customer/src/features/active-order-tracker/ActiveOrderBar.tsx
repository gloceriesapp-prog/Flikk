import { LocalizedText as Text } from "../language/LocalizedText";
import { translateUI, useLanguageRender } from "../language/translate";
// The floating "active order" tracker pill — a white card with a soft charcoal
// border (blue minutes tile like Track Order's, status, "Arriving in N mins", chevron) that sits
// just above the bottom nav whenever the customer has an in-flight order and
// taps through to TrackOrder. OrderDock passes the order (useActiveOrder: one
// shared purchase-history query, no fetch of its own); this file is purely
// presentational + the tap handler.

import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { IconlyChevronRight } from '../../components/icons/iconly';
import type { AppStackParamList } from '../../navigation/types';
import { activeOrderLabel } from './activeOrderLabel';
import { computeDisplayEta } from './activeOrderEta';
import type { ActiveOrder } from './useActiveOrder';
import { DockFrame } from './DockFrame';
import { useBrowseClock } from '../../utils/useBrowseClock';

// Same blue as Track Order's minutes tile (OnTheWayCard).
const ETA_GRADIENT = ['#3B82FF', '#155DFC'] as const;

export function ActiveOrderBar({ active, onHeightChange, navigationBarHeight }: { active: ActiveOrder; onHeightChange?: (height: number) => void; navigationBarHeight?: number }) {
  useLanguageRender();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  // Shared 30s clock (no per-card timer) — re-renders the pill so the ETA
  // ticks down and rolls over without the full tracking screen's 1s clock.
  const now = useBrowseClock();

  const { orderId, isTrip, statusKey, deadlineMs, baseMinutes } = active;
  const title = activeOrderLabel(statusKey);
  const mins = computeDisplayEta({ deadlineMs, baseMinutes, nowMs: now });
  const arrival = `Arriving in ${mins} ${mins === 1 ? 'minute' : 'minutes'}`;

  return (
    <DockFrame navigationBarHeight={navigationBarHeight}>
      <Pressable
        onLayout={(event) => onHeightChange?.(event.nativeEvent.layout.height)}
        accessibilityRole="button"
        accessibilityLabel={translateUI("ui.5850cdf59f0e78a5", {value1: title, value2: arrival}, "Track order, {value1}, {value2}")}
        // paymentMethodLabel is required by the route but unused for this
        // entry point (TrackOrder re-fetches the order) — same empty-string
        // the deep-link path (navigation/linking.ts) already passes.
        onPress={() => navigation.navigate('TrackOrder', { orderId, isTrip, paymentMethodLabel: '' })}
        className="w-full flex-row items-center gap-2.5 self-center rounded-[17px] bg-white px-2.5 py-[7px] active:opacity-90"
        style={{ maxWidth: 340, borderWidth: 1, borderColor: 'rgba(0, 0, 0, 0.24)' }}
      >
        <LinearGradient colors={ETA_GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={{ width: 44, height: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center' }}>
          <Text className="text-[18px] font-bold leading-[20px] text-white">{mins}</Text>
          <Text className="text-[10.5px] font-semibold leading-[12px] text-white">{mins === 1 ? translateUI("ui.1f6fa6f69d185e60", undefined, "min") : translateUI("ui.0c843ea50d04fd8d", undefined, "mins")}</Text>
        </LinearGradient>

        <View className="min-w-0 flex-1">
          {/* Live countdown via computeDisplayEta: never shows 0 — once the
              recorded deadline passes it restarts from the order's reset
              window (15 min, 10 for a short order). */}
          <Text numberOfLines={1} className="text-[15px] font-bold leading-[19px] text-ink">{title}</Text>
          <Text numberOfLines={1} className="text-[13px] font-medium leading-[17px] text-ink/60">{translateUI("ui.a3cb01d9a1c67472", undefined, "Gloceries")}</Text>
        </View>

        <IconlyChevronRight size={18} color="#454C45" />
      </Pressable>
    </DockFrame>
  );
}
