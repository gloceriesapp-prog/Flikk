import { canShowShoppingCart } from '../../navigation/home/cartBarVisibility';
// Android uses a floating white navigation pill. iOS keeps its native glass
// treatment. Both share the existing destinations, mode logic and call action.

import { useState } from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CartBar } from '../CartBar/CartBar';
import { BOTTOM_NAV_HORIZONTAL_INSET } from './layout';
import { BottomNavBarItem } from './BottomNavBarItem';
import { CALL_TO_ORDER_WIDTH, CallToOrderNavButton } from './CallToOrderNavButton';
import { BOTTOM_NAV_TABS } from './data';
import { compactPillFrame, navConfigForVertical } from './navMode';
import { useAppTileStore } from '../../screens/home/app-tiles/useAppTileStore';
import { useVerticalsStore } from '../../screens/home/app-tiles/useVerticals';
import type { AppStackParamList } from '../../navigation/types';
import { shoppingTabAction, type ShoppingTabRoute } from '../../navigation/home/shoppingTabAction';

// The pill's own real height (icon + label + vertical padding) — used to
// vertically CENTER the circle button against it, not bottom-align the
// two (see that Pressable's own comment). Same 73 the CartBar row's own
// animation offset below already treats as the pill's real height.
const PILL_HEIGHT = 73;
// Distance from the safe-area edge up to the pill's own bottom — lowered
// (was +4) per an explicit ask to sit the whole nav a little closer to
// the screen edge.
const PILL_BOTTOM_OFFSET = -10;
// iOS: pill + Call to order button share the row, 16 pt from each edge.
const ROW_INSET = 16;
const SIDE_GAP = 8;
// Call to order button runs to the right screen edge (no right inset); its width
// (CALL_TO_ORDER_WIDTH) lives with the button.

// isLiquidGlassAvailable() alone only confirms the GlassView *component*
// exists — expo-glass-effect's own isGlassEffectAPIAvailable() doc note
// explains why that's not sufficient: some iOS 26 beta builds have the
// component present but the underlying native rendering API not actually
// functional yet (https://github.com/expo/expo/issues/40911), so GlassView
// silently renders flat instead of real glass despite the check passing.
// Checking both is what actually gates on "will this render as glass".
const USE_LIQUID_GLASS = isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

const IS_ANDROID = Platform.OS === 'android';
// Android floats 8 dp above the safe area; iOS retains its existing offset.
const NAV_BOTTOM_OFFSET = IS_ANDROID ? 8 : PILL_BOTTOM_OFFSET;

// This component is mounted fresh inside every screen that renders it
// (HomeScreen, PurchaseScreen, CategoriesScreen, StoreListScreen each render
// their own <BottomNavBar />), so which tab is "active" can't be local state
// seeded once at mount — that only ever reflected whichever tab was tapped
// *from inside this same instance*, not the screen actually on top (e.g.
// arriving at Categories any way other than tapping this exact pill left it
// showing Home as active). Deriving it from the real current route name
// (useRoute, below) instead means it's always correct regardless of how the
// screen was reached — back navigation, a link from another screen, deep
// link, anything.
const ROUTE_TO_TAB_ID: Record<string, string> = {
  Home: 'home',
  PreOrder: 'pre-order',
  Categories: 'categories',
  Purchase: 'orders',
  DealZone: 'deal-zone',
  Store: 'store',
};

interface Props {
  hidden?: SharedValue<number>;
  onBarHeightChange?: (height: number) => void;
  // Measured active-order card height plus spacing, supplied by the home shell.
  cartBottomOffset?: number;
}

export function BottomNavBar({ hidden, cartBottomOffset = 0, onBarHeightChange }: Props) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const route = useRoute();
  // Pre order, Send, or any backend-configured vertical switches the bar on Home.
  const selectedTile = useAppTileStore(state => state.selected);
  const verticals = useVerticalsStore(state => state.verticals);
  const config = navConfigForVertical(selectedTile, route.name, verticals);
  const tabs = config.tabs;
  const activeId = config.homeTab ?? ROUTE_TO_TAB_ID[route.name] ?? BOTTOM_NAV_TABS[0]?.id ?? 'home';
  const { width: screenWidth } = useWindowDimensions();
  // With Call to order: pill on the left, button on the right. Without it
  // (Schedule, Send): a compact pill sized to its tabs, centred.
  // The measured outer height keeps the yellow edge button aligned.
  const [pillHeight, setPillHeight] = useState(IS_ANDROID ? 68 : PILL_HEIGHT);
  const pillFrame = config.callToOrder ? { left: ROW_INSET, right: CALL_TO_ORDER_WIDTH + SIDE_GAP } : compactPillFrame(screenWidth, tabs.length, ROW_INSET);
  const measureBar = (height: number) => { setPillHeight(height); onBarHeightChange?.(height); };
  const openTab = (name: ShoppingTabRoute) => {
    const action = shoppingTabAction(navigation.getState(), name);
    if (action) navigation.dispatch(action);
  };

  // Always-visible fallback for screens that don't drive this (no scroll
  // tracking there yet) — keeping the hook order identical regardless of
  // whether `hidden` was passed.
  const localHidden = useSharedValue(0);
  const navProgress = hidden ?? localHidden;
  const navAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(navProgress.value, [0, 1], [0, 110]) }],
    opacity: interpolate(navProgress.value, [0, 1], [1, 0]),
  }));
  // CartBar row drops down to fill the gap the pill leaves behind when
  // hidden — 73 = PILL_HEIGHT, the same distance the row's own resting
  // position (below) sits above the pill (see that row's own comment).
  // Opacity untouched — this row should stay fully visible throughout,
  // only its position changes.
  const cartBarAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(navProgress.value, [0, 1], [0, IS_ANDROID ? pillHeight + 4 : 73]) }],
  }));

  function handlePress(tabId: string) {
    if (tabId === 'deal-zone') openTab('DealZone');
    if (tabId === 'account') navigation.navigate('Profile');
    // 'bookings' (scheduled orders) and 'my-sends' (Send's orders) are added
    // with their booking flows; the mode's home tab is the page already shown.
    if (tabId === 'categories') openTab('Categories');
    if (tabId === 'orders') openTab('Purchase');
    if (tabId === 'home') openTab('Home');
    if (tabId === 'store') openTab('Store');
    if (tabId === 'pre-order') openTab('PreOrder');
  }

  return (
    <>
      {/* Wraps the pill + side button + fade gradient only — CartBar's own
          row (below) is a sibling outside this Animated.View, so it never
          animates with the pill. absolute/inset-0 so this wrapper spans
          the same full-screen area the fragment's children already
          positioned themselves against (left/right/bottom values below
          are relative to it, not to some collapsed intermediate box). */}
      <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, top: 0 }, navAnimatedStyle]}>
      {/* The white dim/fade gradient that used to sit here (behind the
          pill, over whatever's scrolling underneath) is gone — per an
          explicit ask to leave scrolled content exactly as it looks, not
          washed toward white near the bottom of the screen. The glass
          pill's own blur is what should visually separate it from the
          content now, not a page-wide overlay. */}

      {IS_ANDROID ? (
        <>
          <View testID="android-bottom-nav-pill" onLayout={event => measureBar(event.nativeEvent.layout.height)} style={{
            position: 'absolute', ...pillFrame, bottom: insets.bottom + NAV_BOTTOM_OFFSET,
            borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1,
            borderColor: '#ECEDEF', elevation: 10,
            shadowColor: '#000000', shadowOpacity: 0.12, shadowRadius: 12,
            shadowOffset: { width: 0, height: 3 },
          }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', gap: 2, paddingHorizontal: 4, paddingVertical: 5 }}>
              {tabs.map(tab => <BottomNavBarItem key={tab.id} tab={tab} isActive={tab.id === activeId} onPress={() => handlePress(tab.id)} />)}
            </View>
          </View>
          {config.callToOrder && <View style={{ position: 'absolute', right: 0,
            bottom: insets.bottom + NAV_BOTTOM_OFFSET }}>
            <CallToOrderNavButton height={pillHeight} />
          </View>}
        </>
      ) : (<>
        {/* Pill on the left, Call to order button on the right; both
            get an even shadow halo on every side. */}
        <View
          style={{
            position: 'absolute',
            ...pillFrame,
            bottom: insets.bottom + PILL_BOTTOM_OFFSET,
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.18,
            shadowRadius: 16,
          }}
        >
          {USE_LIQUID_GLASS ? (
            // Real glass/blur materials work by refracting/blurring whatever
            // sits BEHIND them — with nothing there (a plain page background,
            // no scrolled content underneath), a fully-untinted GlassView has
            // nothing to refract and reads as literally invisible instead of
            // a pill. A light baseline tintColor + a hairline border is what
            // keeps the pill visibly present on its own, while colorScheme
            // ="light" + glassEffectStyle="regular" still let real content
            // scrolling behind it show through and refract on top of that
            // baseline — same idea BlurView's own wash+border fallback below
            // already uses, just via the native tint instead of a manual
            // overlay View.
            <GlassView
              glassEffectStyle="regular"
              colorScheme="light"
              // tintColor="rgba(255, 255, 255, 0.95)"
              isInteractive
              style={{ borderRadius: 999, overflow: 'hidden', borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.08)' }}
            >
              <View onLayout={event => measureBar(event.nativeEvent.layout.height)} className="flex-row items-center justify-around px-1 py-1.5">
                {tabs.map((tab) => (
                  <BottomNavBarItem key={tab.id} tab={tab} isActive={tab.id === activeId} onPress={() => handlePress(tab.id)} />
                ))}
              </View>
            </GlassView>
          ) : (
            // BlurView isn't one of NativeWind's auto-patched components — a
            // className here is silently ignored, same as LinearGradient
            // elsewhere in this app. Positioning/rounding must go through
            // style. This branch is iOS-only in practice now (USE_LIQUID_GLASS
            // is false only on very old iOS/Expo Go there) — Android has its
            // own real bar above instead of ever reaching this BlurView
            // fallback.
            <BlurView
              intensity={100}
              tint="light"
              style={{ borderRadius: 999, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(0,0,0,0.08)' }}
            >
              {/* Light wash, not the old dark one — BottomNavBarItem.tsx's
                  icons/text are ink/black now, so the fallback pill needs to
                  stay light too, same reasoning as the GlassView branch's own
                  colorScheme="light" change. */}
              <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.3)' }} />
              <View onLayout={event => measureBar(event.nativeEvent.layout.height)} className="flex-row items-center justify-around px-2 py-2.5">
                {tabs.map((tab) => (
                  <BottomNavBarItem key={tab.id} tab={tab} isActive={tab.id === activeId} onPress={() => handlePress(tab.id)} />
                ))}
              </View>
            </BlurView>
          )}
        </View>
        {config.callToOrder && <View style={{ position: 'absolute', right: 0, bottom: insets.bottom + PILL_BOTTOM_OFFSET, shadowColor: '#000000',
          shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.18, shadowRadius: 16 }}>
          <CallToOrderNavButton height={pillHeight} />
        </View>}
      </>)}

      </Animated.View>

      {/* Cart stays above the measured Android pill (or the existing iOS
          height), and slides down with the navigation's scroll progress. */}
      {config.cart && canShowShoppingCart(route.name) && <Animated.View
        pointerEvents="box-none"
        style={[{ position: 'absolute', left: BOTTOM_NAV_HORIZONTAL_INSET, right: BOTTOM_NAV_HORIZONTAL_INSET, bottom: insets.bottom + NAV_BOTTOM_OFFSET + (IS_ANDROID ? pillHeight : PILL_HEIGHT) + 4 + cartBottomOffset }, cartBarAnimatedStyle]}
        className="flex-row items-center justify-center"
      >
        <CartBar />
      </Animated.View>}
    </>
  );
}
