import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../navigation/types';
import { useAppConfig } from '../../../api/appConfig';
import { useCategorySections } from '../../../components/CategorySections/useCategorySections';
import { CATEGORY_CARD } from './categoryCardLayout';
import { CategoryCard } from './CategoryCard';
import { resolveSpotlightCardItems, type CategoryCardItem } from './categoryCards';

// Home spotlight card row: admin-curated cards (with live category fallback)
// in the 104×133pt Noon layout with a smooth scroll-linked capsule pager bar.
export function CategoryCardRow() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { width: screenWidth } = useWindowDimensions();
  const { copy } = useAppConfig();
  const { data } = useCategorySections();
  const items = useMemo(() => resolveSpotlightCardItems(copy, data), [copy, data]);

  const scrollX = useSharedValue(0);
  const [contentWidth, setContentWidth] = useState(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollX.value = event.contentOffset.x;
  });

  const maxScroll = Math.max(0, contentWidth - screenWidth);
  const showPager = items.length > 0 && maxScroll > 8;
  const thumbWidth = showPager
    ? Math.max(14, Math.min(26, Math.round(CATEGORY_CARD.pagerWidth * (screenWidth / contentWidth))))
    : 20;
  const thumbTravel = Math.max(0, CATEGORY_CARD.pagerWidth - thumbWidth);

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX:
          maxScroll > 0
            ? interpolate(scrollX.value, [0, maxScroll], [0, thumbTravel], Extrapolation.CLAMP)
            : 0,
      },
    ],
  }));

  const handlePress = useCallback(
    (item: CategoryCardItem) => {
      switch (item.targetType) {
        case 'deal_zone':
          navigation.navigate('DealZone');
          break;
        case 'search':
          navigation.navigate('Search');
          break;
        case 'store_tab':
          navigation.navigate('Store');
          break;
        case 'category':
        default:
          if (item.targetId) {
            navigation.navigate('CategoryDetail', {
              categoryId: item.targetId,
              label: item.targetLabel || item.name,
            });
          }
          break;
      }
    },
    [navigation],
  );

  if (!items.length) return null;

  return (
    <View testID="home-category-cards" className="bg-white" style={styles.root}>
      <Animated.ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={CATEGORY_CARD.width + CATEGORY_CARD.gap}
        snapToAlignment="start"
        scrollEventThrottle={16}
        onScroll={onScroll}
        onContentSizeChange={(nextWidth) => setContentWidth(nextWidth)}
        contentContainerStyle={styles.row}
      >
        {items.map((item) => (
          <CategoryCard key={item.id} item={item} onPress={handlePress} />
        ))}
      </Animated.ScrollView>

      {showPager ? (
        <View style={styles.pagerWrap} accessible={false}>
          <View style={styles.pagerTrack}>
            <Animated.View style={[styles.pagerThumb, { width: thumbWidth }, thumbStyle]} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingTop: 12,
    paddingBottom: 10,
  },
  row: {
    paddingHorizontal: CATEGORY_CARD.inset,
    gap: CATEGORY_CARD.gap,
  },
  pagerWrap: {
    marginTop: 12,
    alignItems: 'center',
  },
  pagerTrack: {
    width: CATEGORY_CARD.pagerWidth,
    height: CATEGORY_CARD.pagerHeight,
    borderRadius: 999,
    backgroundColor: CATEGORY_CARD.pagerTrack,
    overflow: 'hidden',
  },
  pagerThumb: {
    height: CATEGORY_CARD.pagerHeight,
    borderRadius: 999,
    backgroundColor: CATEGORY_CARD.pagerActive,
  },
});
