import { HomeSearchActions } from './HomeSearchActions';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../navigation/types';
import { HomeSearchBar } from '../components/HomeSearchBar';
import { HEADER_SURFACE_MIX, HOME_HEADER_COLOR, fadeProgress, useHeaderTint, useHomeHeaderThemeStore } from '../header-theme/homeHeaderTheme';
import { paletteForHeaderColor } from '../header-theme/homeHeaderPalette';

// Home pins this with its category row; Store pins the same sheet on its own.
// One component keeps search actions and corners equal.
export function HomeSearchSheet({ scrollY, tinted = true }: { scrollY: SharedValue<number>; tinted?: boolean }) {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  // A soft continuation of the header, without a dark strip behind search.
  const tint = useHeaderTint();
  const sheetStyle = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(fadeProgress(scrollY.value), [0, 1], [interpolateColor(HEADER_SURFACE_MIX, [0, 1], [tint.value, '#FFFFFF'], 'RGB', { gamma: 1 }), '#FFFFFF']) }));
  // A sky header is a gradient: stay clear over it, then whiten on scroll.
  const sky = !!paletteForHeaderColor(useHomeHeaderThemeStore((state) => state.color ?? HOME_HEADER_COLOR)).headerTo;
  const skyStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(fadeProgress(scrollY.value), [0, 1], ['rgba(255,255,255,0)', 'rgba(255,255,255,0)']),
  }));
  return <Animated.View testID="home-search-sheet"
    className="mt-0.5 flex-row items-end gap-2 rounded-t-[28px] px-4 pb-2 pt-1"
    style={[styles.roundedTop, !tinted ? { backgroundColor: '#FFFFFF' } : sky ? skyStyle : sheetStyle]}>
    <View className="flex-1">
      {/* Soft grey + hairline so search stays visible once the sheet turns white. */}
      <HomeSearchBar onPress={() => navigation.navigate('Search')} borderClassName="border border-[#E3E7ED]" surfaceClassName="bg-[#F5F7FA]" />
    </View>
    <HomeSearchActions />
  </Animated.View>;
}

const styles = StyleSheet.create({ roundedTop: { borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' } });
