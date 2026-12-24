// Shared position for the cards that float just above the bottom nav
// (ActiveOrderBar, RateDeliveryBar). Slides down in lockstep with the nav
// when it hides on scroll, so the card never floats in the gap it leaves.

import { useContext, type ReactNode } from 'react';
import { Platform } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HomeNavigationProgressContext } from '../../navigation/home/HomeNavigationProgressContext';

// Mirrors BottomNavBar's own layout math (kept local rather than importing
// that file's private internals): PILL_HEIGHT 73, and the pill's own bottom
// offset (-10 on iOS where it floats above the safe area, 0 on Android where
// it sits flush). GAP is the breathing room above the pill; the shell adds it
// to the cart's offset too (HomeNavigationShell).
export const PILL_HEIGHT = 73;
// What the cart above must add on top of the card's own height.
export const DOCK_CLEARANCE = 16;
const NAV_BOTTOM_OFFSET = Platform.OS === 'android' ? 0 : -10;
const GAP = 12;

export function DockFrame({ navigationBarHeight = PILL_HEIGHT, children }: { navigationBarHeight?: number; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  // localHidden keeps hook order stable on any surface without the context.
  const localHidden = useSharedValue(0);
  const navProgress = useContext(HomeNavigationProgressContext) ?? localHidden;
  const slideStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(navProgress.value, [0, 1], [0, navigationBarHeight]) }],
  }));
  return (
    // box-none: the empty margins pass taps through to the screen underneath.
    <Animated.View
      pointerEvents="box-none"
      style={[{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + NAV_BOTTOM_OFFSET + navigationBarHeight + GAP }, slideStyle]}
    >
      {children}
    </Animated.View>
  );
}
