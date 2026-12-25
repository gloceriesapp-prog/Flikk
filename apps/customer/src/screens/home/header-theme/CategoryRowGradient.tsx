import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { HOME_HEADER_COLOR, fadeProgress, useHomeHeaderThemeStore } from './homeHeaderTheme';
import { MID_STOP, paletteForHeaderColor } from './homeHeaderPalette';

// A tab with a three-stop palette keeps its top colour behind the header and
// search bar (so the white search bar stays visible) and fades top -> mid
// (45%) -> bottom across the category row under it. The fade gives way to
// the row's own white as the page scrolls. Solid palettes draw nothing.
export function CategoryRowGradient({ scrollY }: { scrollY: SharedValue<number> }) {
  const color = useHomeHeaderThemeStore((state) => state.color ?? HOME_HEADER_COLOR);
  const palette = paletteForHeaderColor(color);
  const stops = useHomeHeaderThemeStore((state) => state.stops);
  const fadeOut = useAnimatedStyle(() => ({ opacity: 1 - fadeProgress(scrollY.value) }));
  // With admin colours the row is the solid last colour already.
  if (stops || (!palette.mid && !palette.row)) return null;
  return (
    <Animated.View pointerEvents="none" accessible={false} style={[StyleSheet.absoluteFill, fadeOut]}>
      <LinearGradient key={color} testID="category-row-gradient" colors={palette.row?.colors ?? [palette.header, palette.mid ?? palette.bottom, palette.bottom]}
        locations={palette.row?.locations ?? [0, MID_STOP, 1]} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}
