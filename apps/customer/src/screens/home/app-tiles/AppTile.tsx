import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';
import { APP_TILE, type AppTileItem } from './appTiles';
import { APP_TILE_PALETTES } from './appTilePalettes';
import { MeatTileWordmark } from './MeatTileWordmark';
import { useVerticalConfig } from './useVerticals';

// Every destination has the same white resting face. Selected faces override
// backend palette colours for Glo Now (green #1E5B33, inverted mark) and Meat
// (yellow card, black mark).
function selectedTileFace(id: AppTileItem['id'], fallback: readonly [string, string]): readonly [string, string] {
  if (id === 'glo-now') return APP_TILE_PALETTES['glo-now'].selected;
  if (id === 'meat') return APP_TILE_PALETTES.meat.selected;
  return fallback;
}
export const AppTile = memo(function AppTile({
  item,
  picked,
  onPress,
  size = APP_TILE.size,
  width = size,
  height = size,
  radius = Math.round((size * APP_TILE.radius) / APP_TILE.size),
}: {
  item: AppTileItem;
  picked: boolean;
  onPress: (item: AppTileItem) => void;
  size?: number;
  width?: number;
  height?: number;
  radius?: number;
}) {
  const keepOwnInk = item.id === 'send';
  const palette = useVerticalConfig(item.id).palette;
  const face = picked ? selectedTileFace(item.id, palette.selected) : APP_TILE.face;
  return <Pressable testID={`app-tile-${item.id}`} accessibilityRole="tab" accessibilityState={{ selected: picked }} accessibilityLabel={item.label} onPress={() => onPress(item)}
    style={({ pressed }) => [styles.frame, { borderRadius: radius }, pressed && styles.pressed]}>
    <LinearGradient colors={face} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}
      style={[styles.tile, { width, height, borderRadius: radius }]}>
      <Wordmark id={item.id} inverted={picked && !keepOwnInk} />
    </LinearGradient>
  </Pressable>;
});

// Inverted (on the tile's own colour): white words, a yellow accent.
const WHITE = { color: '#FFFFFF' };
const ACCENT = { color: '#FFE234' };
function Wordmark({ id, inverted }: { id: AppTileItem['id']; inverted: boolean }) {
  switch (id) {
    case 'glo-now': return <View style={styles.center}>
      <Text style={[styles.glo, inverted && WHITE]}>glo</Text>
      <Text style={[styles.now, inverted && ACCENT]}>NOW</Text>
    </View>;
    case 'meat': return <MeatTileWordmark />;
    case 'puja': return <View style={styles.poojaMark}>
      <Text style={styles.poojaText}>POOJA &</Text>
      <Text style={styles.poojaText}>FLOWERS</Text>
    </View>;
    case 'preorder': return <View style={styles.center}><Text style={[styles.pre, inverted && WHITE]}>pre</Text><Text style={[styles.pre, styles.preTail, inverted && ACCENT]}>order</Text></View>;
    case 'send': return <View style={styles.center}>
      <Text style={styles.sendName}>SEND</Text>
      <Text style={styles.sendTag}>PICK & DROP</Text>
    </View>;
  }
}

const styles = StyleSheet.create({
  frame: { borderRadius: APP_TILE.radius, borderCurve: 'continuous' },
  pressed: { opacity: 0.8 },
  tile: { width: APP_TILE.size, height: APP_TILE.size, borderRadius: APP_TILE.radius, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
  glo: { fontFamily: APP_FONT.extrabold, fontSize: 22, lineHeight: 24, letterSpacing: -0.8, color: '#111111', includeFontPadding: false },
  now: { fontFamily: APP_FONT.extrabold, fontSize: 12.5, lineHeight: 15, letterSpacing: 1.6, color: '#D72620', includeFontPadding: false },
  poojaMark: { alignItems: 'flex-start', alignSelf: 'center' },
  poojaText: { fontFamily: APP_FONT.extrabold, fontSize: 13, lineHeight: 17, letterSpacing: -0.3, color: '#881337', includeFontPadding: false },
  pre: { fontFamily: APP_FONT.extrabold, fontSize: 20, lineHeight: 20, letterSpacing: -0.6, color: APP_TILE_PALETTES.preorder.accent },
  preTail: { color: APP_TILE_PALETTES.preorder.accent },
  sendName: { fontFamily: APP_FONT.extrabold, fontSize: 20, lineHeight: 23, fontStyle: 'italic', letterSpacing: -0.4, color: APP_TILE_PALETTES.send.ink },
  sendTag: { fontFamily: APP_FONT.bold, fontSize: 7.5, lineHeight: 12, letterSpacing: 0.2, color: APP_TILE_PALETTES.send.ink },
});
