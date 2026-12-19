import { canShowShoppingCart } from '../../navigation/home/cartBarVisibility';
// Two genuinely different containers by platform now, per an explicit
// ask — iOS: a floating rounded pill with insets on both sides, real iOS
// 26 Liquid Glass (GlassView, expo-glass-effect) when
// isLiquidGlassAvailable(), falling back to a light BlurView tint
// wherever that native module isn't there (older iOS, Expo Go without
// the dev build). Android: a flat, solid-white, full-device-width bar
// flush with the bottom edge — no glass/blur attempt at all there
// anymore (Android's BlurView backend was never a real blur to begin
// with, just a flat tint — see the iOS branch's own note below for the
// history). GlassView.tsx itself already no-ops to a plain untinted View
// on non-iOS, so this component decides which container to mount rather
// than relying on that no-op alone.
//
// All four tabs have real screens now.
//
// The detached circle button that used to sit to the pill's right is gone
// — per an explicit ask. The pill itself keeps its existing width exactly
// as it was (still narrower than a full left:20/right:20 span, PILL_INSET
// below preserves that same width) rather than widening to fill the space
// the button left behind — that resize wasn't asked for.
//
// Android gets its own real bar, not the iOS pill — per an explicit ask
// to keep iOS exactly as-is (rounded floating glass pill, insets on both
// sides) while Android renders a flat, solid-white, full-device-width bar
// flush with the bottom edge instead. Same tab content/handlers/active-
// tab logic either way, just a different container: BOTTOM_NAV_CONTAINER
// below picks which one actually renders.
//
// `hidden` (optional SharedValue<number>, 0..1) — the nav pill + side
// button + fade gradient animate away (slide down + fade) as this goes
// toward 1, driven by the caller's own scroll handler (HomeScreen.tsx's
// own note on the direction-detection logic); the CartBar row below stays
// untouched and always visible regardless, per an explicit ask ("only add
// to cart section need to be visible"). Screens that don't pass this
// (Purchase/Categories/Store) fall back to a local always-0 value, so the
// pill just never hides there — no behavior change for them.

import { useState } from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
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
import { NAV_MODES, compactPillFrame, navModeFor } from './navMode';
import { useAppTileStore } from '../../screens/home/app-tiles/useAppTileStore';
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
// Android's own bar sits flush at the real bottom edge (paddingBottom:
// insets.bottom absorbs the safe area itself, no floating gap) rather
// than the iOS pill's "float PILL_BOTTOM_OFFSET above insets.bottom"
// trick — so the content box's own top edge is exactly insets.bottom +
// PILL_HEIGHT above the screen bottom on Android, vs. insets.bottom +
// PILL_BOTTOM_OFFSET + PILL_HEIGHT on iOS. CartBar's own resting position
// (below) needs whichever one actually matches, hence 0 here instead of
// PILL_BOTTOM_OFFSET on Android.
const NAV_BOTTOM_OFFSET = IS_ANDROID ? 0 : PILL_BOTTOM_OFFSET;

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
  // Pre order and Send tiles on Home switch the bar to their own tabs.
  const config = NAV_MODES[navModeFor(useAppTileStore(state => state.selected), route.name)];
  const tabs = config.tabs;
  const activeId = config.homeTab ?? ROUTE_TO_TAB_ID[route.name] ?? BOTTOM_NAV_TABS[0]?.id ?? 'home';
  const { width: screenWidth } = useWindowDimensions();
  // With Call to order: pill on the left, button on the right. Without it
  // (Schedule, Send): a compact pill sized to its tabs, centred.
  const pillFrame = config.callToOrder ? { left: ROW_INSET, right: CALL_TO_ORDER_WIDTH + SIDE_GAP } : compactPillFrame(screenWidth, tabs.length, ROW_INSET);
  // The pill's measured height sizes the Call to order button to match.
  const [pillHeight, setPillHeight] = useState(PILL_HEIGHT);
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
    transform: [{ translateY: interpolate(navProgress.value, [0, 1], [0, 73]) }],
  }));

  function handlePress(tabId: string) {
    // Button only for now; no Deal Zone screen or navigation destination yet.
    if (tabId === 'deal-zone') return;
    if (tabId === 'account') navigation.navigate('Profile');
    // 'bookings' (scheduled orders) and 'my-sends' (Send's orders) are added
    // with their booking flows; the mode's home tab is the page already shown.
    if (tabId === 'categories') openTab('Categories');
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
        // Real solid bar, not a glass/blur pill — per an explicit ask,
        // Android gets its own full-device-width white bar flush with the
        // bottom edge instead of the iOS floating pill. left:0/right:0 (no
        // PILL_INSET), no borderRadius, paddingBottom: insets.bottom
        // absorbs the safe area itself rather than floating PILL_BOTTOM_
        // OFFSET above it — same "elevation only" shadow convention the
        // iOS branch's own comment already documents for Android.
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: '#FFFFFF',
            paddingBottom: insets.bottom,
            elevation: 12,
          }}
        >
          {/* Android elevation casts its shadow DOWNWARD, which is off-screen
              for a bar flush at the bottom edge — so the top edge gets no
              visible lift. A thin transparent→ink gradient riding just above
              the bar's top edge paints a soft upward shadow onto the scrolled
              content, giving the bar a clean floating separation. */}
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(16,28,16,0)', 'rgba(16,28,16,0.07)']}
            style={{ position: 'absolute', left: 0, right: 0, top: -12, height: 12 }}
          />
          <View onLayout={event => measureBar(event.nativeEvent.layout.height)} className="flex-row items-center justify-around px-2 py-2.5">
            {tabs.map((tab) => (
              <BottomNavBarItem key={tab.id} tab={tab} isActive={tab.id === activeId} onPress={() => handlePress(tab.id)} />
            ))}
            {config.callToOrder && <View style={{ marginRight: -8 }}><CallToOrderNavButton height={44} /></View>}
          </View>
        </View>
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

      {/* Sits right above the nav bar — insets.bottom + NAV_BOTTOM_OFFSET +
          PILL_HEIGHT + 4 (that last 4 is the gap between the two rows,
          trimmed down from 10 — was reading as too much empty space) —
          while it's visible. NAV_BOTTOM_OFFSET (this file's own note on
          why it differs from PILL_BOTTOM_OFFSET on Android) is what keeps
          this lined up correctly against whichever container actually
          rendered above. When the pill hides
          (navAnimatedStyle above), this row has nothing left to sit above,
          so cartBarAnimatedStyle slides it down by that same ~73px to
          rest near the real screen edge instead of floating in the gap
          the pill left behind — same navProgress driving both, so they
          move in lockstep rather than the cart row lagging/leading the
          pill's own animation. Same left/right margins as the pill row
          above, so both line up while the pill's still shown.
          Free-delivery messaging (the "Unlock FREE Delivery" pill + its
          unlock celebration) was pulled from this bar entirely per an
          explicit ask — just CartBar now, always centered, no locked/
          unlocked/celebrating state to branch on. CartBar itself
          self-nulls when the cart's empty. */}
      {config.cart && canShowShoppingCart(route.name) && <Animated.View
        pointerEvents="box-none"
        style={[{ position: 'absolute', left: BOTTOM_NAV_HORIZONTAL_INSET, right: BOTTOM_NAV_HORIZONTAL_INSET, bottom: insets.bottom + NAV_BOTTOM_OFFSET + PILL_HEIGHT + 4 + cartBottomOffset }, cartBarAnimatedStyle]}
        className="flex-row items-center justify-center"
      >
        <CartBar />
      </Animated.View>}
    </>
  );
}
