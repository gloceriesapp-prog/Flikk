import { useMemo } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useAppConfig } from '../../../api/appConfig';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import { ANDROID_SECTION_HEADING } from '../../../theme/typography';
import { readSpotlightCards } from '../../../../../../packages/home-content/spotlightCards.js';
import { categoryCardSize } from './categoryCardLayout';
import { CategoryCard } from './CategoryCard';
import { useCategoryCards } from './useCategoryCards';

// Home spotlight card row: admin-curated cards (with live category fallback)
// in Noon's layout: three cards and the edge of a fourth.
export function CategoryCardRow() {
  const size = categoryCardSize(useWindowDimensions().width);
  const { copy } = useAppConfig();
  const { items, press } = useCategoryCards();
  useLanguageRender();
  const saved = useMemo(() => readSpotlightCards(copy), [copy]);
  // Admin's heading wins. Live categories are never called brands.
  const heading = saved.heading || (saved.configured && items.some(item => item.logoUrl)
    ? translateUI('home.brands.title', undefined, 'Brands in focus')
    : translateUI('home.shopByCategory.title', undefined, 'Shop by category'));

  if (!items.length) return null;

  return (
    <View testID="home-category-cards" className="bg-white" style={styles.root}>
      <Text accessibilityRole="header" style={[styles.heading, ANDROID_SECTION_HEADING]}>{heading}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={size.width + size.gap}
        snapToAlignment="start"
        contentContainerStyle={{ paddingHorizontal: size.inset, gap: size.gap }}
      >
        {items.map((item) => (
          <CategoryCard key={item.id} item={item} onPress={press} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingTop: 12,
    paddingBottom: 10,
  },
  heading: { fontFamily: APP_FONT.semibold, fontSize: 17, lineHeight: 22, color: '#101C10', paddingHorizontal: 16, marginBottom: 12 },
});
