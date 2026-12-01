import { View } from 'react-native';
import Animated, { type SharedValue } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../navigation/types';
import { HomeSearchBar } from '../components/HomeSearchBar';
import { useHeaderTint, useTintToWhite } from '../header-theme/homeHeaderTheme';
import { NewForYouTile } from './NewForYouTile';

// Home pins this sheet together with its category row. Store keeps it in
// its existing header. One component keeps search actions and corners equal.
export function HomeSearchSheet({ scrollY, tinted = true }: { scrollY: SharedValue<number>; tinted?: boolean }) {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const tint = useHeaderTint();
  const sheetStyle = useTintToWhite(scrollY, tint);
  return <Animated.View testID="home-search-sheet"
    className="mt-0.5 flex-row items-end gap-2 rounded-t-[28px] px-4 pb-2 pt-1"
    style={tinted ? sheetStyle : { backgroundColor: '#FFFFFF' }}>
    <View className="flex-1">
      <HomeSearchBar onPress={() => navigation.navigate('Search')} borderClassName="" surfaceClassName="bg-[#F1F2F4]" />
    </View>
    <NewForYouTile />
  </Animated.View>;
}
