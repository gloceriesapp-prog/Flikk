import { useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import { ScrollView, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useHomeTabs } from '../data/useHomeTabs';
import { useHeaderTint, useHomeHeaderThemeStore } from '../header-theme/homeHeaderTheme';
import { TopHeaderScrollContext } from '../top-header/topHeaderScroll';
import { AppTile } from './AppTile';
import { APP_TILE, appTileDimensions, appTileItems, type AppTileItem } from './appTiles';
import { useAppTileStore } from './useAppTileStore';
import { useVerticalsStore } from './useVerticals';
import { useTileCollapseContext } from './useTileCollapse';
import { selectionHaptic } from '../../../utils/haptics';

const ROW_PAD = { top: 10, bottom: 12 };

// The row spans the screen, so the window width sizes it; HomeScrollingHeader
// and the pill strip use the same numbers to line up with it.
export function useAppTileRow() {
  const tabs = useHomeTabs();
  const verticals = useVerticalsStore(state => state.verticals);
  const items = useMemo(() => appTileItems(tabs.data, verticals), [tabs.data, verticals]);
  const { width } = useWindowDimensions();
  const tile = appTileDimensions(width, items.length);
  return {
    items,
    size: tile.width,
    tileWidth: tile.width,
    tileHeight: tile.height,
    tileRadius: tile.radius,
    height: items.length ? tile.height + ROW_PAD.top + ROW_PAD.bottom : 0,
    padTop: ROW_PAD.top,
  };
}

// Home header, above the delivery time: a sideways row of section tiles.
// A tap only picks the tile; HomeScreen shows its content below, in place.
export function HomeAppTiles() {
  const { items, tileWidth, tileHeight, tileRadius } = useAppTileRow();
  const selected = useAppTileStore(state => state.selected);
  const select = useAppTileStore(state => state.select);
  const pick = useCallback((item: AppTileItem) => {
    if (useAppTileStore.getState().selected !== item.id) selectionHaptic();
    select(item.id);
  }, [select]);
  const scroll = useContext(TopHeaderScrollContext);
  const collapse = useTileCollapseContext();
  const tint = useHeaderTint();
  const emeraldNight = useHomeHeaderThemeStore(state => state.homeVideoVisible);
  // Slide the picked card into view, so a half-shown one does not stay cut off.
  const row = useRef<ScrollView>(null);
  const at = items.findIndex(item => item.id === selected);
  useEffect(() => {
    if (at >= 0) row.current?.scrollTo({ x: Math.max(0, (at - 2) * (tileWidth + APP_TILE.gap)), animated: true });
  }, [at, tileWidth]);
  // Holds still while the header under it scrolls (the delivery row slides
  // beneath, over the header colour), then leaves with the page.
  const pinned = useAnimatedStyle(() => {
    const offset = Math.max(0, scroll?.value ?? 0);
    return { backgroundColor: offset > 0 && !emeraldNight ? tint.value : 'transparent', transform: [{ translateY: Math.min(offset, collapse?.pinFor ?? 0) }] };
  });
  // Fades as the pills (HomeCompactTiles) take over.
  const fade = useAnimatedStyle(() => ({ opacity: 1 - (collapse?.progress.value ?? 0) }));
  if (!items.length) return null;
  return <Animated.View style={[{ zIndex: 1 }, pinned]}><Animated.View style={fade}>
    <ScrollView ref={row} testID="home-app-tiles" horizontal showsHorizontalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={{ paddingHorizontal: APP_TILE.inset, gap: APP_TILE.gap, paddingTop: ROW_PAD.top, paddingBottom: ROW_PAD.bottom }}>
      {items.map((item, index) => <AppTile key={item.id} index={index} item={item} width={tileWidth} height={tileHeight} radius={tileRadius} picked={item.id === selected} onPress={pick} />)}
    </ScrollView>
  </Animated.View></Animated.View>;
}
