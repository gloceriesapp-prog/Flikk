// Rider bottom tab bar — Home · Earnings · Slots · Updates (tabs.ts), passed
// as TabNavigator's `tabBar`, so one instance stays mounted and only the
// content changes when switching tabs.
//
// Full-width, square-cornered bar flush with the bottom edge on both
// platforms — no shadow or top border. Background: iOS uses real Liquid Glass
// (GlassView) when the native API works, else a light BlurView; Android is
// solid white (its BlurView isn't a real blur). A lime-soft indicator slides
// between tabs behind the active icon.
//
// Orders and Profile are tab routes with no button, so the bar hides on them
// and those screens own the whole height.

import { useEffect, useState } from 'react';
import { Animated, Platform, View, type LayoutChangeEvent } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../theme/tokens';
import { BottomNavBarItem, ICON_PILL_H, ICON_PILL_W, ITEM_PAD_TOP } from './BottomNavBarItem';
import { BOTTOM_NAV_TABS } from './tabs';

const ROW_PAD_X = 8;
const ROW_PAD_TOP = 8;
const MIN_BOTTOM_PAD = 8; // devices without a home indicator still get breathing room

// Both checks: the component exists AND the native render API works (some
// iOS 26 betas have one without the other and render flat).
const USE_LIQUID_GLASS = Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
const SHOWS_BAR = new Set<string>(BOTTOM_NAV_TABS.map((t) => t.id));

// Left edge of the indicator pill under tab `index` in a bar `barWidth` wide.
function pillX(barWidth: number, index: number) {
  const tabW = (barWidth - ROW_PAD_X * 2) / BOTTOM_NAV_TABS.length;
  return ROW_PAD_X + index * tabW + (tabW - ICON_PILL_W) / 2;
}

function Background() {
  const fill = { position: 'absolute' as const, top: 0, left: 0, right: 0, bottom: 0 };
  if (Platform.OS === 'android') return <View pointerEvents="none" style={[fill, { backgroundColor: '#FFFFFF' }]} />;
  if (USE_LIQUID_GLASS) return <GlassView pointerEvents="none" glassEffectStyle="regular" colorScheme="light" style={fill} />;
  return (
    <BlurView pointerEvents="none" intensity={100} tint="light" style={fill}>
      <View className="absolute inset-0 bg-white/60" />
    </BlurView>
  );
}

export function BottomNavBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const activeRouteName = state.routes[state.index]?.name;
  const activeIndex = BOTTOM_NAV_TABS.findIndex((t) => t.id === activeRouteName);
  const [width, setWidth] = useState(0);
  const [x] = useState(() => new Animated.Value(0));

  const index = Math.max(activeIndex, 0);
  const target = width > 0 ? pillX(width, index) : 0;

  useEffect(() => {
    if (width > 0) Animated.spring(x, { toValue: target, useNativeDriver: true, speed: 18, bounciness: 6 }).start();
  }, [target, width, x]);

  if (!activeRouteName || !SHOWS_BAR.has(activeRouteName)) return null;

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w === width) return;
    // First measure: jump straight to the active tab, no slide-in from 0.
    if (width === 0) x.setValue(pillX(w, index));
    setWidth(w);
  };

  return (
    <View
      onLayout={onLayout}
      className="absolute inset-x-0 bottom-0"
    >
      <View className="overflow-hidden" style={{ paddingBottom: Math.max(insets.bottom, MIN_BOTTOM_PAD) }}>
        <Background />
        {width > 0 ? (
          <Animated.View
            pointerEvents="none"
            className="absolute rounded-full"
            style={{
              top: ROW_PAD_TOP + ITEM_PAD_TOP,
              left: 0,
              width: ICON_PILL_W,
              height: ICON_PILL_H,
              backgroundColor: colors.limeSoft,
              transform: [{ translateX: x }],
            }}
          />
        ) : null}
        <View className="flex-row" style={{ paddingHorizontal: ROW_PAD_X, paddingTop: ROW_PAD_TOP }}>
          {BOTTOM_NAV_TABS.map((tab) => (
            <BottomNavBarItem
              key={tab.id}
              tab={tab}
              isActive={tab.id === activeRouteName}
              onPress={() => {
                if (tab.id !== activeRouteName) navigation.navigate(tab.id);
              }}
            />
          ))}
        </View>
      </View>
    </View>
  );
}
