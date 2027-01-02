import { HomeSearchActions } from './HomeSearchActions';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { type SharedValue } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../navigation/types';
import { useCampaignTintStore } from '../campaign-cards/campaignTintStore';
import { HomeSearchBar } from '../components/HomeSearchBar';

// Home pins this with its category row; Store pins the same sheet on its own.
// One component keeps search actions and corners equal.
export function HomeSearchSheet({ scrollY, tinted = true }: { scrollY: SharedValue<number>; tinted?: boolean }) {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const glass = useCampaignTintStore(state => state.skin?.glass);
  // Clear over the tab's header colour (the sticky row behind it carries the
  // tint), so no second, paler slab shows around search on any tab.
  return <Animated.View testID="home-search-sheet"
    className={`mt-0.5 flex-row items-end gap-2 rounded-t-[28px] ${Platform.OS === 'android' ? 'px-3' : 'px-4'} pb-2 pt-1`}
    style={[styles.roundedTop, { backgroundColor: tinted ? 'transparent' : '#FFFFFF' }]}>
    <View className="flex-1">
      {/* Soft grey + hairline so search stays visible once the sheet turns white. */}
      <HomeSearchBar onPress={() => navigation.navigate('Search')} borderClassName="border border-[#E3E7ED]" surfaceClassName="bg-white" surfaceColor={glass} />
    </View>
    <HomeSearchActions />
  </Animated.View>;
}

const styles = StyleSheet.create({ roundedTop: { borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' } });
