import { LocalizedText as Text } from "../language/LocalizedText";
import { translateUI, useLanguageRender } from "../language/translate";
// The floating "active order" tracker pill — a white card with a soft charcoal
// border (blue minutes tile like Track Order's, status, "Arriving in N mins", chevron) that sits
// just above the bottom nav whenever the customer has an in-flight order and
// taps through to TrackOrder. All data/logic lives in useActiveOrder (one
// shared purchase-history query, no fetch of its own); this file is purely
// presentational + the tap handler. Renders null when there's no active
// order, so mounting it costs a visible bar only while one exists.

import { useContext, useEffect } from 'react';
import { Platform, Pressable, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { IconlyChevronRight } from '../../components/icons/iconly';
import { HomeNavigationProgressContext } from '../../navigation/home/HomeNavigationProgressContext';
import type { AppStackParamList } from '../../navigation/types';
import { activeOrderLabel } from './activeOrderLabel';
import { computeDisplayEta } from './activeOrderEta';
import { useActiveOrder } from './useActiveOrder';
import { useBrowseClock } from '../../utils/useBrowseClock';

// Mirrors BottomNavBar's own layout math (kept local rather than importing
// that file's private internals): PILL_HEIGHT 73, and the pill's own bottom
// offset (-10 on iOS where it floats above the safe area, 0 on Android where
// it sits flush). GAP is the tight breathing room above the pill — matched to
// CartBar's own +4. The home shell places CartBar above this card using its
// measured height, so both remain visible as the navigation bar animates.
const PILL_HEIGHT = 73;
const NAV_BOTTOM_OFFSET = Platform.OS === 'android' ? 0 : -10;
const GAP = 4;
// Same blue as Track Order's minutes tile (OnTheWayCard).
const ETA_GRADIENT = ['#3B82FF', '#155DFC'] as const;

export function ActiveOrderBar({ onHeightChange, navigationBarHeight = PILL_HEIGHT }: { onHeightChange?: (height: number) => void; navigationBarHeight?: number }) {
  useLanguageRender();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const insets = useSafeAreaInsets();
  // Shared 30s clock (no per-card timer) — re-renders the pill so the ETA
  // ticks down and rolls over without the full tracking screen's 1s clock.
  const now = useBrowseClock();
  // Same scroll progress the BottomNavBar hides on (HomeNavigationShell owns
  // it, provided via context). localHidden keeps hook order stable on any
  // surface that doesn't provide it. The card slides DOWN by PILL_HEIGHT in
  // lockstep with the nav hiding — so when the pill slides away on scroll,
  // this drops to the bottom edge instead of floating in the gap it left.
  const localHidden = useSharedValue(0);
  const navProgress = useContext(HomeNavigationProgressContext) ?? localHidden;
  const slideStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(navProgress.value, [0, 1], [0, navigationBarHeight]) }],
  }));
  const active = useActiveOrder();
  const hasActiveOrder = !!active;
  useEffect(() => {
    if (!hasActiveOrder) onHeightChange?.(0);
  }, [hasActiveOrder, onHeightChange]);
  if (!active) return null;

  const { orderId, isTrip, statusKey, deadlineMs, baseMinutes } = active;
  const title = activeOrderLabel(statusKey);
  const mins = computeDisplayEta({ deadlineMs, baseMinutes, nowMs: now });
  const arrival = `Arriving in ${mins} ${mins === 1 ? 'minute' : 'minutes'}`;

  return (
    // box-none: the empty margins around the pill pass taps through to the
    // screen underneath; only the Pressable itself captures them. slideStyle
    // drops it to the bottom in lockstep with the nav bar on scroll.
    <Animated.View
      pointerEvents="box-none"
      style={[{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + NAV_BOTTOM_OFFSET + navigationBarHeight + GAP }, slideStyle]}
    >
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
    </Animated.View>
  );
}
