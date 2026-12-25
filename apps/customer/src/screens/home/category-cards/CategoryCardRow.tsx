import { useCallback, useMemo } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useAppConfig } from '../../../api/appConfig';
import { useCategorySections } from '../../../components/CategorySections/useCategorySections';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import { readSpotlightCards } from '../../../../../../packages/home-content/spotlightCards.js';
import { categoryCardSize } from './categoryCardLayout';
import { CategoryCard } from './CategoryCard';
import { resolveSpotlightCardItems, type CategoryCardItem } from './categoryCards';
import { useOpenTarget } from './useOpenTarget';

// Home spotlight card row: admin-curated cards (with live category fallback)
// in Noon's layout: three cards and the edge of a fourth.
export function CategoryCardRow({ inPanel = false }: { inPanel?: boolean }) {
  const size = categoryCardSize(useWindowDimensions().width);
  const { copy } = useAppConfig();
  const { data } = useCategorySections();
  const { open, canOpen } = useOpenTarget();
  useLanguageRender();
  const target = (item: CategoryCardItem) => ({ targetType: item.targetType, targetId: item.targetId, targetParentId: item.targetParentId, label: item.targetLabel || item.name });
  // A card whose tab or product list has nothing to open is not shown.
  const items = useMemo(() => resolveSpotlightCardItems(copy, data).filter((item) => canOpen(target(item))), [copy, data, canOpen]);
  const saved = useMemo(() => readSpotlightCards(copy), [copy]);
  // Admin's heading wins. Live categories are never called brands.
  const heading = saved.heading || (saved.configured && items.some(item => item.logoUrl)
    ? translateUI('home.brands.title', undefined, 'Brands in focus')
    : translateUI('home.shopByCategory.title', undefined, 'Shop by category'));

  const handlePress = useCallback((item: CategoryCardItem) => open(target(item)), [open]);

  if (!items.length) return null;

  return (
    <View testID="home-category-cards" className={inPanel ? undefined : 'bg-white'} style={inPanel ? styles.inPanel : styles.root}>
      {inPanel ? null : <Text accessibilityRole="header" style={styles.heading}>{heading}</Text>}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={size.width + size.gap}
        snapToAlignment="start"
        contentContainerStyle={{ paddingHorizontal: size.inset, gap: size.gap }}
      >
        {items.map((item) => (
          <CategoryCard key={item.id} item={item} onPress={handlePress} />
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
  // On the festive panel's colour: the panel's own title is the heading.
  inPanel: { paddingTop: 6 },
  heading: { fontFamily: APP_FONT.semibold, fontSize: 17, lineHeight: 22, color: '#101C10', paddingHorizontal: 16, marginBottom: 12 },
});
