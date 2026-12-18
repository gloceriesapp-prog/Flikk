import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';
import { APP_TILE, type AppTileItem } from './appTiles';
import { APP_TILE_PALETTES } from './appTilePalettes';

// Every destination has the same white resting face. Only the picked tile
// takes its destination colour; the amber Send wordmark retains dark ink.
export const AppTile = memo(function AppTile({ item, picked, onPress, size = APP_TILE.size }: { item: AppTileItem; picked: boolean; onPress: (item: AppTileItem) => void; size?: number }) {
  const special = item.id === 'send';
  const palette = APP_TILE_PALETTES[item.id];
  return <Pressable testID={`app-tile-${item.id}`} accessibilityRole="tab" accessibilityState={{ selected: picked }} accessibilityLabel={item.label} onPress={() => onPress(item)}
    style={({ pressed }) => [styles.frame, pressed && styles.pressed]}>
    <LinearGradient colors={picked ? palette.selected : APP_TILE.face} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}
      style={[styles.tile, { width: size, height: size, borderRadius: Math.round(size * APP_TILE.radius / APP_TILE.size) }]}>
      <Wordmark id={item.id} inverted={picked && !special} />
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
    case 'meat': return <Stacked top="MEAT &" bottom="SEAFOOD" color={inverted ? '#FFFFFF' : APP_TILE_PALETTES.meat.accent} />;
    case 'puja': return <View style={styles.center}>
      <Text style={[styles.mallige, inverted && WHITE]}>Mallige</Text>
      <Text style={[styles.puja, inverted && ACCENT]}>& PUJA</Text>
    </View>;
    case 'preorder': return <View style={styles.center}><Text style={[styles.pre, inverted && WHITE]}>pre</Text><Text style={[styles.pre, styles.preTail, inverted && ACCENT]}>order</Text></View>;
    case 'send': return <View style={styles.center}>
      <Text style={styles.sendName}>SEND</Text>
      <Text style={styles.sendTag}>PICK & DROP</Text>
    </View>;
  }
}

function Stacked({ top, bottom, color }: { top: string; bottom: string; color: string }) {
  return <View style={styles.center}>
    <Text style={[styles.small, { color }]}>{top}</Text>
    <Text style={[styles.big, { color }]}>{bottom}</Text>
  </View>;
}

const styles = StyleSheet.create({
  frame: { borderRadius: APP_TILE.radius, borderCurve: 'continuous' },
  pressed: { opacity: 0.8 },
  tile: { width: APP_TILE.size, height: APP_TILE.size, borderRadius: APP_TILE.radius, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  center: { alignItems: 'center' },
  glo: { fontFamily: APP_FONT.extrabold, fontSize: 24, lineHeight: 26, letterSpacing: -1, color: '#111111' },
  now: { fontFamily: APP_FONT.extrabold, fontSize: 14, lineHeight: 16, letterSpacing: 1.5, color: '#D72620' },
  small: { fontFamily: APP_FONT.extrabold, fontSize: 13, lineHeight: 15, letterSpacing: -0.2 },
  big: { fontFamily: APP_FONT.extrabold, fontSize: 14, lineHeight: 17, letterSpacing: 0.2 },
  mallige: { fontFamily: APP_FONT.extrabold, fontSize: 15, lineHeight: 17, letterSpacing: -0.4, color: '#2F6B1F' },
  puja: { fontFamily: APP_FONT.extrabold, fontSize: 13, lineHeight: 15, letterSpacing: 0.8, color: '#C2560C' },
  pre: { fontFamily: APP_FONT.extrabold, fontSize: 20, lineHeight: 20, letterSpacing: -0.6, color: APP_TILE_PALETTES.preorder.accent },
  preTail: { color: APP_TILE_PALETTES.preorder.accent },
  sendName: { fontFamily: APP_FONT.extrabold, fontSize: 20, lineHeight: 23, fontStyle: 'italic', letterSpacing: -0.4, color: APP_TILE_PALETTES.send.ink },
  sendTag: { fontFamily: APP_FONT.bold, fontSize: 7.5, lineHeight: 12, letterSpacing: 0.2, color: APP_TILE_PALETTES.send.ink },
});
