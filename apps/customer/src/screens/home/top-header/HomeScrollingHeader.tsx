import { useRoute } from '@react-navigation/native';
import { EmeraldNightBackground } from './EmeraldNightBackground';
/** @jsxImportSource react */
import { useContext, useMemo, useState } from 'react';
import { StyleSheet, type LayoutChangeEvent } from 'react-native';
import Animated, { runOnJS, useAnimatedReaction, useAnimatedStyle } from 'react-native-reanimated';
import { TopHeaderScrollContext } from './topHeaderScroll';
import { useHomeHeaderThemeStore } from '../header-theme/homeHeaderTheme';
import { useHeaderColors } from '../header-theme/useHeaderColors';
import { useCustomHeaderTheme } from '../header-theme/useCustomHeaderTheme';
import { EMERALD_NIGHT_GRADIENT } from '../header-theme/homeHeaderPalette';
import { homeHeaderTranslation, homeSkyFrame } from './homeHeaderLayout';
import { useAppTileStore } from '../app-tiles/useAppTileStore';
import { SendBackground } from '../app-tiles/views/send/SendBackground';
import { AppTopHeader } from './AppTopHeader';
import { HomeCompactTiles } from '../app-tiles/HomeCompactTiles';
import { useAppTileRow } from '../app-tiles/HomeAppTiles';
import { TileCollapseContext, useTileCollapse } from '../app-tiles/useTileCollapse';
import { HeaderSky } from '../header-sky/HeaderSky';
import { CampaignTint } from '../campaign-cards/CampaignTint';

// Delivery and location scroll away; search/categories share the list's
// sticky row. The list reserves this header's measured height. Translating it out keeps
// the scroll viewport fixed; shrinking a sibling of the list causes Android
// to adjust its offset and can reopen the delivery row mid-scroll.
export function HomeScrollingHeader({ top, height, onLayout }: {
  top: number; height: number; onLayout: (event: LayoutChangeEvent) => void;
}) {
  const videoEnabled = useHomeHeaderThemeStore(state => state.homeVideoVisible);
  const route = useRoute();
  const skyScene = useHomeHeaderThemeStore(state => state.sky);
  const sky = route.name === 'Home' ? skyScene : null;
  const homeVideo = route.name === 'Home' && videoEnabled && !sky;
  const sendHeader = useAppTileStore(state => state.selected === 'send') && route.name === 'Home';
  const scroll = useContext(TopHeaderScrollContext);
  const { top: topColor, mid: rowTopColor } = useHeaderColors();
  const customTheme = useCustomHeaderTheme();
  const hasOwnColors = useHomeHeaderThemeStore(state => !!state.stops);
  const customStrip = customTheme.enabled && !sendHeader && !hasOwnColors ? (customTheme.statusStripColor ?? customTheme.topColor) : null;
  // The strip is the header's top colour, and turns into the search row's
  // colour as the header scrolls away. Only opacity animates.
  const stripColor = customStrip ?? (homeVideo ? EMERALD_NIGHT_GRADIENT[0] : topColor);
  const collapsedStyle = useAnimatedStyle(() => ({ opacity: (customStrip && !sky) || homeVideo ? 0 : Math.max(0, Math.min(1, (scroll?.value ?? 0) / Math.max(1, height))) }));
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
  // The sky rests once its header has scrolled out of sight.
  const [skyVisible, setSkyVisible] = useState(true);
  useAnimatedReaction(() => (scroll?.value ?? 0) < Math.max(1, height), (visible, previous) => {
    if (visible !== previous) runOnJS(setSkyVisible)(visible);
  }, [height]);
  // Keep native layout stable: a zero-height clipping window can retain stale
  // clipping after Android Fabric restores the translated content. Both native
  // wrappers pass empty-space taps through, so the pinned search stays usable.
  return <TileCollapseContext.Provider value={collapse}>
    {homeVideo && <Animated.View testID="home-emerald-header-background" pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden', zIndex: 29 }, skyWindowStyle]}>
      <Animated.View testID="home-emerald-header-artwork" style={[{ height: top + (height || 100), transformOrigin: 'top' }, skyArtworkStyle]}>
        <EmeraldNightBackground height={top + (height || 100)} />
      </Animated.View>
    </Animated.View>}
    {sky && !sendHeader && <Animated.View testID="home-header-sky-background" pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, height: top + (height || 100), zIndex: 29 }, movingStyle]}>
      <HeaderSky sky={sky} height={top + (height || 100)} visible={skyVisible} />
    </Animated.View>}
    <Animated.View testID="home-status-strip" pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: top, zIndex: homeVideo || sky ? 28 : 31, backgroundColor: stripColor }]}>
      <Animated.View testID="home-status-strip-collapsed" style={[StyleSheet.absoluteFill, { backgroundColor: rowTopColor }, collapsedStyle]} />
      {sendHeader && <SendBackground offset={0} headerHeight={height} />}
      <CampaignTint />
    </Animated.View>
    <Animated.View testID="home-header-window" collapsable={false} pointerEvents="box-none" style={{ position: 'absolute', top, left: 0, right: 0, height: height || undefined, overflow: 'hidden', zIndex: 30 }}>
      <Animated.View testID="home-moving-header" collapsable={false} pointerEvents="box-none" onLayout={onLayout} style={movingStyle}>
        {sendHeader && <SendBackground offset={top} headerHeight={height} />}
        <AppTopHeader scrollWithPage videoBackground={homeVideo || !!sky} />
      </Animated.View>
    </Animated.View>
    {route.name === 'Home' && <HomeCompactTiles top={top} />}
  </TileCollapseContext.Provider>;
}
