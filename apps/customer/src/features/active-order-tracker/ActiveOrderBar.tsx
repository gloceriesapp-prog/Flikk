import { LocalizedText as Text } from "../language/LocalizedText";
import { translateUI, useLanguageRender } from "../language/translate";
// The floating "active order" tracker — a white card (blue minutes tile, status, "Arriving in N mins", chevron) that sits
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
import { DockCard } from './DockCard';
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
        className="w-full active:opacity-90"
      >
        <DockCard>
          <LinearGradient colors={ETA_GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={{ width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' }}>
            <Text className="text-[16px] font-extrabold leading-[18px] text-white">{mins}</Text>
            <Text className="text-[9.5px] font-bold leading-[11px] text-white">{mins === 1 ? translateUI("ui.1f6fa6f69d185e60", undefined, "min") : translateUI("ui.0c843ea50d04fd8d", undefined, "mins")}</Text>
          </LinearGradient>

          <View className="min-w-0 flex-1">
            {/* Live countdown via computeDisplayEta: never shows 0 — once the
                recorded deadline passes it restarts from the order's reset
                window (15 min, 10 for a short order). */}
            <Text numberOfLines={1} className="text-[14px] font-bold leading-[18px] text-ink">{title}</Text>
            <Text numberOfLines={1} className="text-[12px] font-medium leading-[15px] text-ink/60">{translateUI("ui.a3cb01d9a1c67472", undefined, "Gloceries")}</Text>
          </View>

          <View className="h-7 w-7 items-center justify-center rounded-full bg-[#EDF3FF]">
            <IconlyChevronRight size={16} color="#155DFC" />
          </View>
        </DockCard>
      </Pressable>
    </DockFrame>
  );
}
