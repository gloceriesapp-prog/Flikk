import { Pressable, ScrollView, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';
import { useHeaderTint, useHomeHeaderThemeStore } from '../header-theme/homeHeaderTheme';
import { HOME_TILE_STRIP } from '../top-header/homeHeaderLayout';
import { APP_TILE, type AppTileId, type AppTileItem } from './appTiles';
import { APP_TILE_PALETTES } from './appTilePalettes';
import { useAppTileRow } from './HomeAppTiles';
import { useAppTileStore } from './useAppTileStore';
import { useVerticalConfig } from './useVerticals';
import { useTileCollapseContext, useTilesCollapsed } from './useTileCollapse';
import { selectionHaptic } from '../../../utils/haptics';

const SHORT: Record<AppTileId, string> = {
  'glo-now': 'glo NOW', meat: 'Meat & Seafood', puja: 'POOJA & FLOWERS', preorder: 'preorder', send: 'SEND',
};
const PILL = 28;

// The tiles' pinned form once Home scrolls: the same cards, same width and
// place, shrunk to a short pill, so switching stays one tap away mid-feed.
export function HomeCompactTiles({ top }: { top: number }) {
  const { items, tileWidth } = useAppTileRow();
  const selected = useAppTileStore(state => state.selected);
  const select = useAppTileStore(state => state.select);
  const collapse = useTileCollapseContext();
  const shown = useTilesCollapsed(collapse?.progress);
  // The header's bottom colour, same as the pinned search row and the
  // status strip once scrolled, so the folded header is one colour.
  const tint = useHeaderTint('bottom');
  const emeraldNight = useHomeHeaderThemeStore(state => state.homeVideoVisible);
  const strip = useAnimatedStyle(() => ({ opacity: collapse?.progress.value ?? 0, backgroundColor: emeraldNight ? 'transparent' : tint.value }));
  // The compact strip cross-fades with the large tiles. Its own pills must
  // always fit inside the pinned 44pt window, including Android Fabric remounts.
  const pick = (id: AppTileId) => {
    if (id !== selected) selectionHaptic();
    select(id);
  };
  if (!items.length) return null;
  return <Animated.View testID="home-compact-tiles" pointerEvents={shown ? 'box-none' : 'none'}
    accessibilityElementsHidden={!shown} importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
    style={[styles.strip, { top }, strip]}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentInsetAdjustmentBehavior="never" style={styles.scroller} contentContainerStyle={styles.row}>
      {items.map(item => <Pill key={item.id} item={item} width={tileWidth} picked={item.id === selected} onPress={pick} />)}
    </ScrollView>
  </Animated.View>;
}

function Pill({ item, width, picked, onPress }: { item: AppTileItem; width: number; picked: boolean; onPress: (id: AppTileId) => void }) {
  const vertical = useVerticalConfig(item.id);
  const palette = vertical.palette ?? APP_TILE_PALETTES[item.id];
  const bg = !picked ? '#FFFFFF'
    : item.id === 'glo-now' ? APP_TILE_PALETTES['glo-now'].selected[1]
    : item.id === 'meat' ? APP_TILE_PALETTES.meat.selected[1]
    : palette.selected[1];
  const ink = item.id === 'meat' ? '#000000' : (palette.pillInk ?? (picked ? '#FFFFFF' : palette.accent));
  return <Pressable testID={`compact-tile-${item.id}`} accessibilityRole="tab" accessibilityState={{ selected: picked }}
    accessibilityLabel={item.label} onPress={() => onPress(item.id)} style={({ pressed }) => pressed && styles.pressed}>
    <Animated.View testID={`compact-pill-${item.id}`} style={[styles.pill, { width, backgroundColor: bg }]}>
      {item.id === 'glo-now' ? (
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.label}>
          <Text style={picked ? styles.gloInkActive : styles.gloInk}>glo </Text>
          <Text style={picked ? styles.nowInkActive : styles.nowInk}>NOW</Text>
        </Text>
      ) : (
        <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.label, { color: ink }]}>{vertical.shortLabel ?? SHORT[item.id]}</Text>
      )}
    </Animated.View>
  </Pressable>;
}

const styles = StyleSheet.create({
  strip: { position: 'absolute', left: 0, right: 0, height: HOME_TILE_STRIP, zIndex: 32, overflow: 'hidden' },
  scroller: { height: HOME_TILE_STRIP, flexGrow: 0 },
  row: { paddingHorizontal: APP_TILE.inset, paddingVertical: (HOME_TILE_STRIP - PILL) / 2, gap: APP_TILE.gap, alignItems: 'center' },
  pill: { height: PILL, borderRadius: 10, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  pressed: { opacity: 0.8 },
  label: { fontFamily: APP_FONT.extrabold, fontSize: 12.5, lineHeight: 15, includeFontPadding: false, letterSpacing: -0.2 },
  gloInk: { fontFamily: APP_FONT.extrabold, fontSize: 12.5, lineHeight: 15, includeFontPadding: false, letterSpacing: -0.2, color: '#111111' },
  nowInk: { fontFamily: APP_FONT.extrabold, fontSize: 12.5, lineHeight: 15, includeFontPadding: false, letterSpacing: -0.2, color: '#D72620' },
  gloInkActive: { fontFamily: APP_FONT.extrabold, fontSize: 12.5, lineHeight: 15, includeFontPadding: false, letterSpacing: -0.2, color: '#FFFFFF' },
  nowInkActive: { fontFamily: APP_FONT.extrabold, fontSize: 12.5, lineHeight: 15, includeFontPadding: false, letterSpacing: -0.2, color: '#FFE234' },
});
