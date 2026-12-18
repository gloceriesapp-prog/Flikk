import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';
import { APP_TILE, TILE_FILL, type AppTileItem } from './appTiles';

// One header tile: a white squircle with the section's wordmark, or the
// yellow Send badge. Picked: filled with its own colour in a white ring,
// wordmark inverted.
export const AppTile = memo(function AppTile({ item, picked, onPress }: { item: AppTileItem; picked: boolean; onPress: (item: AppTileItem) => void }) {
  const special = item.id === 'send';
  return <Pressable testID={`app-tile-${item.id}`} accessibilityRole="tab" accessibilityState={{ selected: picked }} accessibilityLabel={item.label} onPress={() => onPress(item)}
    style={({ pressed }) => [styles.shadow, picked && styles.lifted, pressed && styles.pressed]}>
    <LinearGradient colors={special ? APP_TILE.special : picked ? TILE_FILL[item.id as keyof typeof TILE_FILL] : APP_TILE.face} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}
      style={[styles.tile, special && styles.special, picked && styles.picked]}>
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
    case 'meat': return <Stacked top="MEAT &" bottom="SEAFOOD" color={inverted ? '#FFFFFF' : '#8B2332'} />;
    case 'puja': return <View style={styles.center}>
      <Text style={[styles.mallige, inverted && WHITE]}>Mallige</Text>
      <Text style={[styles.puja, inverted && ACCENT]}>& PUJA</Text>
    </View>;
    case 'preorder': return <View style={styles.center}><Text style={[styles.pre, inverted && WHITE]}>pre</Text><Text style={[styles.pre, styles.preTail, inverted && ACCENT]}>order</Text></View>;
    case 'send': return <View style={styles.badge}>
      <Text style={styles.badgeText}>SEND</Text>
      <View style={styles.ribbon}><Text style={styles.ribbonText}>PICK & DROP</Text></View>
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
  shadow: { borderRadius: APP_TILE.radius, borderCurve: 'continuous', shadowColor: '#3A0A06', shadowOpacity: 0.28, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  lifted: { transform: [{ translateY: -2 }], shadowOpacity: 0.4, shadowRadius: 9 },
  pressed: { transform: [{ scale: 0.95 }] },
  tile: { width: APP_TILE.size, height: APP_TILE.size, borderRadius: APP_TILE.radius, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)' },
  picked: { borderWidth: 2.5, borderColor: '#FFFFFF' },
  special: { padding: 7, paddingBottom: 9 },
  center: { alignItems: 'center' },
  glo: { fontFamily: APP_FONT.extrabold, fontSize: 24, lineHeight: 26, letterSpacing: -1, color: '#111111' },
  now: { fontFamily: APP_FONT.extrabold, fontSize: 14, lineHeight: 16, letterSpacing: 1.5, color: '#D72620' },
  small: { fontFamily: APP_FONT.extrabold, fontSize: 13, lineHeight: 15, letterSpacing: -0.2 },
  big: { fontFamily: APP_FONT.extrabold, fontSize: 14, lineHeight: 17, letterSpacing: 0.2 },
  mallige: { fontFamily: APP_FONT.extrabold, fontSize: 15, lineHeight: 17, letterSpacing: -0.4, color: '#2F6B1F' },
  puja: { fontFamily: APP_FONT.extrabold, fontSize: 13, lineHeight: 15, letterSpacing: 0.8, color: '#C2560C' },
  pre: { fontFamily: APP_FONT.extrabold, fontSize: 20, lineHeight: 20, letterSpacing: -0.6, color: '#1F3FC4' },
  preTail: { color: '#155DFC' },
  // Red badge with a dark outline; the black ribbon overlaps its lower edge.
  badge: { flex: 1, alignSelf: 'stretch', borderRadius: 12, borderCurve: 'continuous', backgroundColor: '#D72620', borderWidth: 2, borderColor: '#2A1A18', alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: APP_FONT.extrabold, fontSize: 19, fontStyle: 'italic', letterSpacing: -0.3, color: '#FFFFFF', marginTop: -10,
    textShadowColor: 'rgba(0,0,0,0.35)', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 0 },
  ribbon: { position: 'absolute', left: -4, right: -4, bottom: -6, backgroundColor: '#1A1A1A', borderWidth: 1.5, borderColor: '#FFFFFF', borderRadius: 4, paddingVertical: 1.5, alignItems: 'center' },
  ribbonText: { fontFamily: APP_FONT.extrabold, fontSize: 7.5, fontStyle: 'italic', letterSpacing: 0.4, color: '#FFFFFF' },
});
