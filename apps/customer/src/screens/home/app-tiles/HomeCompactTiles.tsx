import { Pressable, ScrollView, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';
import { useHeaderTint } from '../header-theme/homeHeaderTheme';
import { HOME_TILE_STRIP } from '../top-header/homeHeaderLayout';
import { APP_TILE, type AppTileId, type AppTileItem } from './appTiles';
import { APP_TILE_PALETTES } from './appTilePalettes';
import { useAppTileRow } from './HomeAppTiles';
import { useAppTileStore } from './useAppTileStore';
import { useTileCollapseContext, useTilesCollapsed } from './useTileCollapse';

const SHORT: Record<AppTileId, string> = {
  'glo-now': 'glo NOW', meat: 'MEAT & FISH', puja: 'PUJA', preorder: 'preorder', send: 'SEND',
};
const PILL = 28;

// The tiles' pinned form once Home scrolls: the same cards, same width and
// place, shrunk to a short pill, so switching stays one tap away mid-feed.
export function HomeCompactTiles({ top }: { top: number }) {
  const { items, size, padTop } = useAppTileRow();
  const selected = useAppTileStore(state => state.selected);
  const select = useAppTileStore(state => state.select);
  const collapse = useTileCollapseContext();
  const shown = useTilesCollapsed(collapse?.progress);
  // The header's bottom colour, same as the pinned search row and the
  // status strip once scrolled, so the folded header is one colour.
  const tint = useHeaderTint('bottom');
  const strip = useAnimatedStyle(() => ({ opacity: collapse?.progress.value ?? 0, backgroundColor: tint.value }));
  // Starts at the tile's height and shrinks, so it reads as the tile folding.
  const pill = useAnimatedStyle(() => ({ height: PILL + (size - PILL) * (1 - (collapse?.progress.value ?? 0)) }));
  return <Animated.View testID="home-compact-tiles" pointerEvents={shown ? 'box-none' : 'none'}
    accessibilityElementsHidden={!shown} importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
    style={[styles.strip, { top }, strip]}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, { paddingTop: padTop - 2 }]}>
      {items.map(item => <Pill key={item.id} item={item} width={size} picked={item.id === selected} onPress={select} style={pill} />)}
    </ScrollView>
  </Animated.View>;
}

function Pill({ item, width, picked, onPress, style }: { item: AppTileItem; width: number; picked: boolean; onPress: (id: AppTileId) => void; style: object }) {
  const palette = APP_TILE_PALETTES[item.id];
  const ink = item.id === 'send' ? palette.ink : picked ? '#FFFFFF' : palette.accent;
  return <Pressable testID={`compact-tile-${item.id}`} accessibilityRole="tab" accessibilityState={{ selected: picked }}
    accessibilityLabel={item.label} onPress={() => onPress(item.id)} style={({ pressed }) => pressed && styles.pressed}>
    <Animated.View style={[styles.pill, { width, backgroundColor: picked ? palette.selected[1] : '#FFFFFF' }, style]}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.label, { color: ink }]}>{SHORT[item.id]}</Text>
    </Animated.View>
  </Pressable>;
}

const styles = StyleSheet.create({
  strip: { position: 'absolute', left: 0, right: 0, height: HOME_TILE_STRIP, zIndex: 32, overflow: 'hidden' },
  row: { paddingHorizontal: APP_TILE.inset, gap: APP_TILE.gap, alignItems: 'flex-start' },
  pill: { borderRadius: 10, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  pressed: { opacity: 0.8 },
  label: { fontFamily: APP_FONT.extrabold, fontSize: 12.5, lineHeight: 15, letterSpacing: -0.2 },
});
