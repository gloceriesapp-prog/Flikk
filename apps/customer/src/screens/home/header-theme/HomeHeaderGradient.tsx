import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { HOME_HEADER_COLOR, useHeaderTint, useHomeHeaderThemeStore } from './homeHeaderTheme';
import { HeaderColorBackdrop } from './HeaderColorBackdrop';
import { ALL_HEADER_GRADIENT, ALL_HEADER_GRADIENT_LOCATIONS, EMERALD_NIGHT_GRADIENT, EMERALD_NIGHT_LOCATIONS, EMERALD_NIGHT_PALETTE, HOME_TAB_PALETTES, MEAT_HEADER_GRADIENT, MEAT_HEADER_GRADIENT_LOCATIONS, paletteForHeaderColor } from './homeHeaderPalette';

// The ETA, mode switch and search share the same animated top colour.
// The category row owns the lower gradient; no second colour clock here.
export function HomeHeaderGradient() {
  const tint = useHeaderTint();
  const style = useAnimatedStyle(() => ({ backgroundColor: tint.value }));
  const color = useHomeHeaderThemeStore((state) => state.color ?? HOME_HEADER_COLOR);
  const palette = paletteForHeaderColor(color);
  const colors = palette === EMERALD_NIGHT_PALETTE ? EMERALD_NIGHT_GRADIENT : palette === HOME_TAB_PALETTES.all ? ALL_HEADER_GRADIENT : palette === HOME_TAB_PALETTES.meat ? MEAT_HEADER_GRADIENT : [palette.header, palette.headerTo ?? palette.bottom] as const;
  const locations = palette === EMERALD_NIGHT_PALETTE ? EMERALD_NIGHT_LOCATIONS : palette === HOME_TAB_PALETTES.all ? ALL_HEADER_GRADIENT_LOCATIONS : palette === HOME_TAB_PALETTES.meat ? MEAT_HEADER_GRADIENT_LOCATIONS : undefined;
  return (
    <Animated.View
      testID="home-header-gradient-current"
      pointerEvents="none"
      accessible={false}
      style={[StyleSheet.absoluteFill, style]}
    >
      <HeaderColorBackdrop color={palette.header} />
      {/* Sky palettes fade down to where the category row's gradient starts. */}
      {palette.headerTo && palette.headerTo !== palette.header && <LinearGradient testID="home-header-sky" start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} colors={colors} locations={locations} style={StyleSheet.absoluteFill} />}
    </Animated.View>
  );
}
