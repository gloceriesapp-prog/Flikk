import { memo, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  interpolateColor, ReduceMotion, useAnimatedStyle, useSharedValue,
  withDelay, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';
import { APP_TILE, type AppTileItem } from './appTiles';
import { APP_TILE_PALETTES } from './appTilePalettes';
import { MeatTileWordmark } from './MeatTileWordmark';
import { useVerticalConfig } from './useVerticals';

// Cards rest white. The picked card fills with its own colour; Glo Now and Meat
// use fixed brand faces, the others the backend palette.
function selectedTileFace(id: AppTileItem['id'], fallback: readonly [string, string]): string {
  if (id === 'glo-now') return APP_TILE_PALETTES['glo-now'].selected[1];
  if (id === 'meat') return APP_TILE_PALETTES.meat.selected[0];
  return fallback[1];
}

const SYSTEM = { reduceMotion: ReduceMotion.System } as const;
const STAGGER_MS = 45;

// Three motions, all off when the phone asks for reduced motion: cards rise in
// one after another, dip under a finger, and the picked one fills and pops.
export const AppTile = memo(function AppTile({
  item,
  picked,
  onPress,
  index = 0,
  width = APP_TILE.size,
  height = APP_TILE.size,
  radius = APP_TILE.radius,
}: {
  item: AppTileItem;
  picked: boolean;
  onPress: (item: AppTileItem) => void;
  index?: number;
  width?: number;
  height?: number;
  radius?: number;
}) {
  const face = selectedTileFace(item.id, useVerticalConfig(item.id).palette.selected);
  const enter = useSharedValue(0);
  const press = useSharedValue(1);
  const pop = useSharedValue(1);
  const fill = useSharedValue(picked ? 1 : 0);
  const wasPicked = useRef(picked);
  useEffect(() => {
    enter.value = withDelay(index * STAGGER_MS, withTiming(1, { duration: 260, ...SYSTEM }), ReduceMotion.System);
  }, [enter, index]);
  useEffect(() => {
    fill.value = withTiming(picked ? 1 : 0, { duration: 180, ...SYSTEM });
    if (picked && !wasPicked.current) {
      pop.value = withSequence(withTiming(1.07, { duration: 110, ...SYSTEM }), withSpring(1, { damping: 11, stiffness: 220, ...SYSTEM }));
    }
    wasPicked.current = picked;
  }, [picked, fill, pop]);
  const motion = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: (1 - enter.value) * 8 }, { scale: press.value * pop.value }],
  }));
  const colour = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(fill.value, [0, 1], [APP_TILE.face, face]) }), [face]);
  return <Pressable testID={`app-tile-${item.id}`} accessibilityRole="tab" accessibilityState={{ selected: picked }} accessibilityLabel={item.label} onPress={() => onPress(item)}
    onPressIn={() => { press.value = withTiming(0.94, { duration: 80, ...SYSTEM }); }}
    onPressOut={() => { press.value = withSpring(1, { damping: 12, stiffness: 260, ...SYSTEM }); }}>
    <Animated.View style={motion}>
      <Animated.View testID={`app-tile-face-${item.id}`} style={[styles.tile, { width, height, borderRadius: radius }, colour]}>
        <Wordmark id={item.id} inverted={picked && item.id !== 'send'} />
      </Animated.View>
    </Animated.View>
  </Pressable>;
});

// Inverted (on the tile's own colour): white words, a yellow accent.
const WHITE = { color: '#FFFFFF' };
const ACCENT = { color: '#FFE234' };
function Wordmark({ id, inverted }: { id: AppTileItem['id']; inverted: boolean }) {
  switch (id) {
    case 'glo-now': return <View style={styles.center}>
      <Text maxFontSizeMultiplier={1} style={[styles.glo, inverted && WHITE]}>glo</Text>
      <Text maxFontSizeMultiplier={1} style={[styles.now, inverted && ACCENT]}>NOW</Text>
    </View>;
    case 'meat': return <MeatTileWordmark />;
    case 'puja': return <View style={styles.poojaMark}>
      <Text maxFontSizeMultiplier={1} style={[styles.poojaText, inverted && WHITE]}>POOJA &</Text>
      <Text maxFontSizeMultiplier={1} style={[styles.poojaText, inverted && ACCENT]}>FLOWERS</Text>
    </View>;
    case 'preorder': return <View style={styles.center}><Text maxFontSizeMultiplier={1} style={[styles.pre, inverted && WHITE]}>pre</Text><Text maxFontSizeMultiplier={1} style={[styles.pre, styles.preTail, inverted && ACCENT]}>order</Text></View>;
    case 'send': return <View style={styles.center}>
      <Text maxFontSizeMultiplier={1} style={styles.sendName}>SEND</Text>
      <Text maxFontSizeMultiplier={1} style={styles.sendTag}>PICK & DROP</Text>
    </View>;
  }
}

// Sizes fit a 72 dp card; large system text must not push past it.
const MARK = { includeFontPadding: false } as const;
const styles = StyleSheet.create({
  tile: { borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
  glo: { ...MARK, fontFamily: APP_FONT.extrabold, fontSize: 22, lineHeight: 24, letterSpacing: -0.8, color: '#111111' },
  now: { ...MARK, fontFamily: APP_FONT.extrabold, fontSize: 12.5, lineHeight: 15, letterSpacing: 1.6, color: '#D72620' },
  poojaMark: { alignItems: 'flex-start', alignSelf: 'center' },
  poojaText: { ...MARK, fontFamily: APP_FONT.extrabold, fontSize: 13, lineHeight: 17, letterSpacing: -0.3, color: '#881337' },
  pre: { ...MARK, fontFamily: APP_FONT.extrabold, fontSize: 20, lineHeight: 20, letterSpacing: -0.6, color: APP_TILE_PALETTES.preorder.accent },
  preTail: { color: APP_TILE_PALETTES.preorder.accent },
  sendName: { ...MARK, fontFamily: APP_FONT.extrabold, fontSize: 20, lineHeight: 23, fontStyle: 'italic', letterSpacing: -0.4, color: APP_TILE_PALETTES.send.ink },
  sendTag: { ...MARK, fontFamily: APP_FONT.bold, fontSize: 7.5, lineHeight: 12, letterSpacing: 0.2, color: APP_TILE_PALETTES.send.ink },
});
