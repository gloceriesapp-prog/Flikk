import { useRoute } from '@react-navigation/native';
import { EmeraldNightBackground } from './EmeraldNightBackground';
/** @jsxImportSource react */
import { useContext, useMemo } from 'react';
import { type LayoutChangeEvent } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle } from 'react-native-reanimated';
import { TopHeaderScrollContext } from './topHeaderScroll';
import { useHeaderTint, useHomeHeaderThemeStore } from '../header-theme/homeHeaderTheme';
import { useCustomHeaderTheme } from '../header-theme/useCustomHeaderTheme';
import { ALL_HEADER_GRADIENT_LOCATIONS, EMERALD_NIGHT_GRADIENT, HOME_TAB_PALETTES, MEAT_HEADER_GRADIENT, MEAT_HEADER_GRADIENT_LOCATIONS } from '../header-theme/homeHeaderPalette';
import { homeHeaderTranslation, homeSkyFrame } from './homeHeaderLayout';
import { useAppTileStore } from '../app-tiles/useAppTileStore';
import { SendBackground } from '../app-tiles/views/send/SendBackground';
import { AppTopHeader } from './AppTopHeader';
import { HomeCompactTiles } from '../app-tiles/HomeCompactTiles';
import { useAppTileRow } from '../app-tiles/HomeAppTiles';
import { TileCollapseContext, useTileCollapse } from '../app-tiles/useTileCollapse';

// Delivery and location scroll away; search/categories share the list's
// sticky row. The list reserves this header's measured height. Translating it out keeps
// the scroll viewport fixed; shrinking a sibling of the list causes Android
// to adjust its offset and can reopen the delivery row mid-scroll.
export function HomeScrollingHeader({ top, height, onLayout }: {
  top: number; height: number; onLayout: (event: LayoutChangeEvent) => void;
}) {
  const videoEnabled = useHomeHeaderThemeStore(state => state.homeVideoVisible);
  const route = useRoute();
  const homeVideo = route.name === 'Home' && videoEnabled;
  const sendHeader = useAppTileStore(state => state.selected === 'send') && route.name === 'Home';
  const scroll = useContext(TopHeaderScrollContext);
  const tint = useHeaderTint();
  const bottomTint = useHeaderTint('bottom');
  const meatHeader = useHomeHeaderThemeStore(state => state.color === HOME_TAB_PALETTES.meat.header);
  const customTheme = useCustomHeaderTheme();
  const customStrip = customTheme.enabled && !sendHeader ? (customTheme.statusStripColor ?? customTheme.topColor) : null;
  const meatGradient = meatHeader && !!HOME_TAB_PALETTES.meat.mid;
  // Keep the status strip in the same palette as the visible header while
  // it scrolls away; Android's solid Meat palette stays solid throughout.
  const statusStyle = useAnimatedStyle(() => ({ backgroundColor: customStrip ? customStrip : homeVideo ? EMERALD_NIGHT_GRADIENT[0] : meatGradient ? interpolateColor(
    Math.max(0, Math.min(1, (scroll?.value ?? 0) / Math.max(1, height))),
    [...MEAT_HEADER_GRADIENT_LOCATIONS], [...MEAT_HEADER_GRADIENT],
  ) : interpolateColor(
    Math.max(0, Math.min(1, (scroll?.value ?? 0) / Math.max(1, height * ALL_HEADER_GRADIENT_LOCATIONS[1]))),
    [0, 1], [tint.value, bottomTint.value],
  ) }));
  const skyWindowStyle = useAnimatedStyle(() => ({ height: homeSkyFrame(scroll?.value ?? 0, height || 100, top).height }));
  const skyArtworkStyle = useAnimatedStyle(() => {
    const frame = homeSkyFrame(scroll?.value ?? 0, height || 100, top);
    return { transform: [{ translateY: frame.translateY }, { scaleY: frame.scaleY }] };
  });
  // Tiles hold still until the rows under them (delivery) have scrolled
  // away, then fold into pills (Noon's header).
  const tileRow = useAppTileRow();
  const pinFor = Math.max(24, (height || 0) - tileRow.height);
  const progress = useTileCollapse(pinFor);
  const collapse = useMemo(() => ({ progress, pinFor }), [progress, pinFor]);
  const movingStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: homeHeaderTranslation(scroll?.value ?? 0, height) }],
  }));
  // Keep native layout stable: a zero-height clipping window can retain stale
  // clipping after Android Fabric restores the translated content. Both native
  // wrappers pass empty-space taps through, so the pinned search stays usable.
  return <TileCollapseContext.Provider value={collapse}>
    {homeVideo && <Animated.View testID="home-emerald-header-background" pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden', zIndex: 29 }, skyWindowStyle]}>
      <Animated.View testID="home-emerald-header-artwork" style={[{ height: top + (height || 100), transformOrigin: 'top' }, skyArtworkStyle]}>
        <EmeraldNightBackground height={top + (height || 100)} />
      </Animated.View>
    </Animated.View>}
    <Animated.View testID="home-status-strip" pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: top, zIndex: homeVideo ? 28 : 31 }, statusStyle]}>{sendHeader && <SendBackground offset={0} headerHeight={height} />}</Animated.View>
    <Animated.View testID="home-header-window" collapsable={false} pointerEvents="box-none" style={{ position: 'absolute', top, left: 0, right: 0, height: height || undefined, overflow: 'hidden', zIndex: 30 }}>
      <Animated.View testID="home-moving-header" collapsable={false} pointerEvents="box-none" onLayout={onLayout} style={movingStyle}>
        {sendHeader && <SendBackground offset={top} headerHeight={height} />}
        <AppTopHeader scrollWithPage videoBackground={homeVideo} />
      </Animated.View>
    </Animated.View>
    {route.name === 'Home' && <HomeCompactTiles top={top} />}
  </TileCollapseContext.Provider>;
}
