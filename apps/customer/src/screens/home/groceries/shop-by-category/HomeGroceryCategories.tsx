import { useWindowDimensions } from 'react-native';
import { useQueries } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../../navigation/types';
import { useLanguageRender } from '../../../../features/language/translate';
import { useLocationStore } from '../../../../store/useLocationStore';
import { subCategoriesQuery } from '../../../category-detail/useRealCategoryDetail';
import { TallCard, tallCardSize } from '../../sliding-banners/TallCard';
import { CardScroller } from '../../sliding-banners/TallCardRow';
import { useCategorySections } from '../../../../components/CategorySections/useCategorySections';
import { groceryCard, groceryCategories } from './groceryPages';

// Dark enough for the card's white title.
const COLORS: [string, string][] = [['#F0655A', '#D7362C'], ['#E2403C', '#8F1717'], ['#E89A2C', '#B96A0A'], ['#4F8FE0', '#2559B5'], ['#4CBF74', '#238A48']];

// Grocery tab: the grocery categories as the same cards as the Meat tab, at admin's categories slot.
// Photos come from the same sidebar responses the pages use; empty pages are
// left out.
export function HomeGroceryCategories() {
  useLanguageRender();
  const size = tallCardSize(useWindowDimensions().width);
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const location = useLocationStore(state => state.location);
  const categories = groceryCategories(useCategorySections().data);
  const cards = useQueries({
    queries: categories.map(category => subCategoriesQuery(category.id, location)),
    combine: results => categories.map((category, index) => groceryCard(category, results[index]?.data)).filter(card => card.count !== 0),
  });
  if (!cards.length) return null;
  return <CardScroller testID="home-grocery-categories" count={cards.length}>
    {cards.map((card, index) => {
      const [bgFrom, bgTo] = COLORS[index % COLORS.length]!;
      return <TallCard key={card.id} testID="grocery-category-card" width={size.width} height={size.height}
        card={{ title: card.title, imageUrl: card.imageUrl ?? '', bgFrom, bgTo }}
        onPress={() => navigation.navigate('CategoryDetail', { categoryId: card.id, label: card.title })} />;
    })}
  </CardScroller>;
}
