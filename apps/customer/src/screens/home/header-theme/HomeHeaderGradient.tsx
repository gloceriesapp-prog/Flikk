import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { HOME_HEADER_COLOR, useHeaderTint, useHomeHeaderThemeStore } from './homeHeaderTheme';
import { ALL_HEADER_GRADIENT, HOME_TAB_PALETTES, paletteForHeaderColor } from './homeHeaderPalette';

// The ETA, mode switch and search share the same animated top colour.
// The category row owns the lower gradient; no second colour clock here.
export function HomeHeaderGradient() {
  const tint = useHeaderTint();
  const style = useAnimatedStyle(() => ({ backgroundColor: tint.value }));
  const color = useHomeHeaderThemeStore((state) => state.color ?? HOME_HEADER_COLOR);
  const palette = paletteForHeaderColor(color);
  return (
    <Animated.View
      testID="home-header-gradient-current"
      pointerEvents="none"
      accessible={false}
      style={[StyleSheet.absoluteFill, style]}
    >
      {/* Sky palettes fade down to where the category row's gradient starts. */}
      {palette.headerTo && palette.headerTo !== palette.header && <LinearGradient testID="home-header-sky" colors={palette === HOME_TAB_PALETTES.all ? ALL_HEADER_GRADIENT : [palette.header, palette.headerTo]} locations={palette === HOME_TAB_PALETTES.all ? [0, 0.48, 1] : undefined} style={StyleSheet.absoluteFill} />}
    </Animated.View>
  );
}
