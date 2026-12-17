import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';
import { APP_TILE, type AppTileItem } from './appTiles';

// One header tile: a soft blush square with the section's wordmark, or the
// yellow Udupi Specials badge that stands out on the red header.
export const AppTile = memo(function AppTile({ item, onPress }: { item: AppTileItem; onPress: (item: AppTileItem) => void }) {
  const special = item.id === 'udupi';
  return <Pressable testID={`app-tile-${item.id}`} accessibilityRole="button" accessibilityLabel={item.label} onPress={() => onPress(item)}
    style={({ pressed }) => [styles.tile, special && styles.special, pressed && styles.pressed]}>
    <Wordmark id={item.id} />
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
  tile: { width: APP_TILE.size, height: APP_TILE.size, borderRadius: APP_TILE.radius, backgroundColor: APP_TILE.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  special: { backgroundColor: '#FFE234', borderWidth: 2, borderColor: '#1A1A1A', padding: 5 },
  pressed: { transform: [{ scale: 0.95 }] },
  center: { alignItems: 'center' },
  brand: { fontFamily: APP_FONT.extrabold, fontSize: 15.5, letterSpacing: -0.6, color: '#111111' },
  small: { fontFamily: APP_FONT.extrabold, fontSize: 11, letterSpacing: -0.3, color: '#111111', lineHeight: 13 },
  big: { fontFamily: APP_FONT.extrabold, fontSize: 19, letterSpacing: 0.2, lineHeight: 22 },
  pre: { fontFamily: APP_FONT.extrabold, fontSize: 20, lineHeight: 20, letterSpacing: -0.6, color: '#1F3FC4' },
  preTail: { color: '#155DFC' },
  badge: { flex: 1, alignSelf: 'stretch', borderRadius: 12, backgroundColor: '#D72620', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  badgeText: { fontFamily: APP_FONT.extrabold, fontSize: 18, fontStyle: 'italic', letterSpacing: -0.4, color: '#FFFFFF', marginTop: -8 },
  ribbon: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#1A1A1A', paddingVertical: 2, alignItems: 'center' },
  ribbonText: { fontFamily: APP_FONT.extrabold, fontSize: 8.5, letterSpacing: 1, color: '#FFFFFF' },
});
