import {isLightHeaderColor} from '../header-theme/homeHeaderPalette';
import { translateUI, useLanguageRender } from "../../../features/language/translate";
// Top-of-Home block: ETA, location, avatar, search. Everything below this is
// the future browse/discovery surface (PRD C3/C4) — not built yet.
//
// Background is a 4-stop gradient that swaps per selected category
// (categoryHeaderGradients.ts) — All stays the deep emerald jewel-tone
// (same family as SeasonalSection.tsx's own card), Groceries/Fresh/
// Meat & Fish/Regional/Bakery each get their own distinct premium
// palette, per an explicit ask for more "premium-ness" when switching
// tabs. activeCategoryName is resolved by HomeScreen.tsx (it already has
// the real tab list from useHomeTabs); this component only needs the
// name to look up, not the tab list itself.
//
// The gradient's bottomColor is threaded down into CategoryTabs so the
// selected tab's own "scoop" cutout (CategoryTabItem.tsx) matches
// whatever color the header actually is right there — a hardcoded scoop
// color would show a visible seam against every non-'all' gradient.
//
// ETA/location and the avatar (now part of the same row via
// DeliveryModeSwitcher, not a separate always-visible element) both
// collapse away on scroll — search and category tabs stay fixed.
//
// Frosted-glass scroll state (per a reference screenshot): as the page
// scrolls past CollapsibleHeaderTop's own collapse distance, the gradient
// fades OUT (hidden entirely once fully scrolled, not just dimmed) while a
// BlurView fades IN at the same rate, underneath the search bar/tabs
// (never blurring them — they sit in a separate, always-crisp layer above
// it). Since this header is stickyHeaderIndices={[0]} (HomeScreen.tsx),
// the real page content keeps scrolling past behind it — once the
// gradient is transparent, that BlurView is blurring the actual scrolled
// content showing through, a true frosted-glass-over-content effect, not
// a self-blur of this header's own background. (A thin gold accent line
// along the bottom edge was tried here and removed per an explicit ask —
// CategoryTabItem's own shadow, added for the same frosted state, is
// enough separation on its own.) Search bar/category tabs need no color
// changes for this: both already carry their own light backing
// (HomeSearchBar's white pill, CategoryTabItem's white/peach capsule)
// regardless of what's behind them, so they stay legible against the
// gradient AND against the frosted state.
//
// On iOS, that frosted layer is real Liquid Glass (GlassView, expo-glass-
// effect) — same primitive DeliveryModeSwitcher.tsx already uses for its
// own pill, per a later ask for "more blur... liquid glass effect" rather
// than a plain tinted blur. GlassView's own Android/web fallback renders
// as an unstyled, non-blurring View (its own library's documented
// behavior, same note DeliveryModeSwitcher.tsx makes), so BlurView stays
// underneath as the real cross-platform blur — GlassView layers its glass
// sheen on top of that on iOS; on Android/web it's invisible and BlurView
// alone (intensity bumped up for "more blur") does the work.
//
// The OS status bar itself (clock/signal/battery) switches from white
// icons to real black ones once scrolled past this same point — no
// background box behind it, just the OS icon color itself flipping, since
// the frosted/blurred header behind it reads light enough for black icons
// to stay legible directly against it. That flip is owned by HomeScreen.tsx
// (StatusBar's own `style` prop can't be driven by a worklet/shared value
// the way everything else on this screen is — it's a plain string synced
// from a useAnimatedReaction), not this file; this component only ever
// renders the visual header itself.

import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView } from 'expo-glass-effect';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import { CollapsibleHeaderTop, COLLAPSE_DISTANCE } from './CollapsibleHeaderTop';
import { HeaderBackgroundGradient } from './HeaderBackgroundGradient';
import { HomeSearchBar } from './HomeSearchBar';
import { useActiveHeaderGradient } from '../data/useActiveHeaderGradient';
import { RegionalHeaderArtwork } from '../regional/header/RegionalHeaderArtwork';
import { IconlyArrowLeft } from '../../../components/icons/iconly';

interface Props {
  onBack?: () => void;
  onChangeLocation: () => void;
  onOpenSearch: () => void;
  // Resolved by HomeScreen.tsx — 'all' for the Home discovery view. Drives
  // which gradient renders.
  activeCategoryName: string;
  // The admin festival tab's header colour when that tab is selected.
  activeFestivalHeaderColor?: string;
  scrollY: SharedValue<number>;
  // Screens with artwork immediately below can join it to the header.
  bottomSpacing?: number;
  // 10:30 PM–6:00 AM IST (utils/operatingHours.ts) — still drives
  // CollapsibleHeaderTop's LocationSelector text ("Closed for now"/"Opens
  // 6:00 AM tomorrow"); no longer swaps the header's own background color
  // (removed per an explicit ask, "remove that red... keep it as how it is
  // only bg").
  isClosed?: boolean;
}

export function HomeHeader({
  onBack,
  onChangeLocation,
  onOpenSearch,
  activeCategoryName,
  activeFestivalHeaderColor,
  scrollY,
  bottomSpacing = 28,
  isClosed = false,
}: Props) {
  useLanguageRender();
  // useSpotlightAccent=false — per an explicit ask, the header no longer
  // follows whichever SpotlightCarousel card is currently on screen; it
  // just shows the plain per-category gradient. SpotlightHeaderBleed.tsx's
  // own background still uses that spotlight accent for itself (its own
  // call to this same hook), unaffected by this — the header's own
  // gradient is a separate resolution now.
  const gradient = useActiveHeaderGradient(activeCategoryName, false, activeFestivalHeaderColor);
  const hasHeaderArtwork = activeCategoryName.trim().toLowerCase() === 'regional';

  // Primary header copy and controls use white. Search and category cards
  // keep dark text on their own white surfaces via their existing styles.
  const isLightHeader = isLightHeaderColor(gradient.bottomColor);

  // Same [0, COLLAPSE_DISTANCE] scroll window CollapsibleHeaderTop already
  // uses for its own fold — the frosted state and the folded-away ETA row
  // finish transitioning at exactly the same scroll position, so nothing
  // here reads as arriving early/late relative to that.
  const frostedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, COLLAPSE_DISTANCE], [0, 1], Extrapolation.CLAMP),
  }));
  // Exact inverse of frostedStyle — the gradient must actually reach 0
  // opacity (not just dim) once scrolled, or the BlurView above it would
  // just be blurring this color instead of the real content behind it.
  const gradientStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, COLLAPSE_DISTANCE], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <View className="overflow-hidden">
      {/* HeaderBackgroundGradient — the one shared file that actually
          renders a background gradient layer for Home (its own note on
          why); explicit style here is just this scroll-fade wrapper's own
          opacity animation, not a second copy of the gradient-positioning
          logic that file already owns. */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, gradientStyle]}>
        <HeaderBackgroundGradient
          colors={gradient.colors}
          // Settle into the body's shared colour before the category row,
          // leaving a continuous surface underneath the tabs and banner.
          locations={[0, gradient.stops[1] * 0.75, gradient.stops[2] * 0.75, 0.75]}
        >
          {hasHeaderArtwork && <RegionalHeaderArtwork />}
        </HeaderBackgroundGradient>
      </Animated.View>

      {/* Sits between the gradient and the real content below — blurs
          only the gradient/rays layer, never the search bar or tabs
          rendered on top of it, and never tints it — same colors as the
          unscrolled header, just soft-focused, per an explicit ask to
          keep the background exactly as it already was. pointerEvents=
          "none" so it never steals a touch meant for whatever's beneath
          it. */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, frostedStyle]}>
        {Platform.OS === 'android' ? (
          // Android: expo-blur's dimezisBlurView falls back to "none" (no real
          // blur), which left scrolled content bleeding through behind the
          // search bar. Use a solid white backing instead — it fades in on
          // scroll via frostedStyle, so the header reads clean + white. Per
          // request, Android-only; iOS keeps the real blur + liquid glass.
          <View style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFFFF' }]} />
        ) : (
          <>
            {/* intensity caps at 100 — stronger blur comes from (1) the native
                Gaussian method and (2) a second stacked pass re-blurring the
                already-blurred output for a visibly deeper frost. */}
            <BlurView intensity={100} tint="light" blurMethod="dimezisBlurView" style={StyleSheet.absoluteFill} />
            <BlurView intensity={100} tint="light" blurMethod="dimezisBlurView" style={StyleSheet.absoluteFill} />
            <GlassView glassEffectStyle="regular" colorScheme="light" style={StyleSheet.absoluteFill} />
          </>
        )}
      </Animated.View>

      <View className="pt-safe">
        {onBack && (
          <View className="px-5">
            <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.eec78426776352f1", undefined, "Back to Home")} onPress={onBack} className="h-11 w-11 items-center justify-center" hitSlop={8}>
              <IconlyArrowLeft size={24} color="#101C10" />
            </Pressable>
          </View>
        )}
        {/* No pt-5 here anymore — CollapsibleHeaderTop now owns that top
            spacing itself, animated down to a small residual on scroll
            (see that component's own note on why). */}
        <View className="px-6">
          <CollapsibleHeaderTop scrollY={scrollY} onChangeLocation={onChangeLocation} isClosed={isClosed} light={isLightHeader} />
        </View>

        {/* Search bar owns the gap before the content below the header now
            that the category-tabs row is gone. */}
        <View className="px-6" style={{ paddingBottom: bottomSpacing }}>
          <HomeSearchBar onPress={onOpenSearch} />
        </View>
      </View>
    </View>
  );
}
