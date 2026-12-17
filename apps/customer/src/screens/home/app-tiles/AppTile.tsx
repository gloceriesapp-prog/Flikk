import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';
import { APP_TILE, type AppTileItem } from './appTiles';

// One header tile: a soft blush square with the section's wordmark, or the
// yellow Udupi Specials badge that stands out on the red header.
export const AppTile = memo(function AppTile({ item, onPress }: { item: AppTileItem; onPress: (item: AppTileItem) => void }) {
  const special = item.id === 'udupi';
  // Outer view casts the shadow; the inner face clips to the squircle.
  return <Pressable testID={`app-tile-${item.id}`} accessibilityRole="button" accessibilityLabel={item.label} onPress={() => onPress(item)}
    style={({ pressed }) => [styles.shadow, pressed && styles.pressed]}>
    <LinearGradient colors={special ? APP_TILE.special : APP_TILE.face} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={[styles.tile, special && styles.special]}>
      <Wordmark id={item.id} />
    </LinearGradient>
  </Pressable>;
});

function Wordmark({ id }: { id: AppTileItem['id'] }) {
  switch (id) {
    case 'gloceries': return <Text style={styles.brand}>gloceries</Text>;
    case 'fresh': return <Stacked top="gloceries" bottom="FRESH" color="#1F7A36" />;
    case 'meat': return <Stacked top="gloceries" bottom="MEAT" color="#8B2332" />;
    case 'preorder': return <View style={styles.center}><Text style={styles.pre}>pre</Text><Text style={[styles.pre, styles.preTail]}>order</Text></View>;
    case 'udupi': return <View style={styles.badge}>
      <Text style={styles.badgeText}>UDUPI</Text>
      <View style={styles.ribbon}><Text style={styles.ribbonText}>SPECIALS</Text></View>
    </View>;
  }
}

function Stacked({ top, bottom, color }: { top: string; bottom: string; color: string }) {
  return <View style={styles.center}>
    <Text style={styles.small}>{top}</Text>
    <Text style={[styles.big, { color }]}>{bottom}</Text>
  </View>;
}

const styles = StyleSheet.create({
  shadow: { borderRadius: APP_TILE.radius, borderCurve: 'continuous', shadowColor: '#5A0B07', shadowOpacity: 0.28, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  tile: { width: APP_TILE.size, height: APP_TILE.size, borderRadius: APP_TILE.radius, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)' },
  special: { borderWidth: 0, padding: 7, paddingBottom: 9 },
  pressed: { transform: [{ scale: 0.95 }] },
  center: { alignItems: 'center' },
  brand: { fontFamily: APP_FONT.extrabold, fontSize: 15.5, letterSpacing: -0.6, color: '#111111' },
  small: { fontFamily: APP_FONT.extrabold, fontSize: 11, letterSpacing: -0.3, color: '#111111', lineHeight: 13 },
  big: { fontFamily: APP_FONT.extrabold, fontSize: 19, letterSpacing: 0.2, lineHeight: 22 },
  pre: { fontFamily: APP_FONT.extrabold, fontSize: 20, lineHeight: 20, letterSpacing: -0.6, color: '#1F3FC4' },
  preTail: { color: '#155DFC' },
  // Red badge with a dark outline; the black ribbon overlaps its lower edge.
  badge: { flex: 1, alignSelf: 'stretch', borderRadius: 12, borderCurve: 'continuous', backgroundColor: '#D72620', borderWidth: 2, borderColor: '#2A1A18', alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: APP_FONT.extrabold, fontSize: 19, fontStyle: 'italic', letterSpacing: -0.5, color: '#FFFFFF', marginTop: -10,
    textShadowColor: 'rgba(0,0,0,0.35)', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 0 },
  ribbon: { position: 'absolute', left: -4, right: -4, bottom: -6, backgroundColor: '#1A1A1A', borderWidth: 1.5, borderColor: '#FFFFFF', borderRadius: 4, paddingVertical: 1.5, alignItems: 'center' },
  ribbonText: { fontFamily: APP_FONT.extrabold, fontSize: 8.5, fontStyle: 'italic', letterSpacing: 0.8, color: '#FFFFFF' },
});
