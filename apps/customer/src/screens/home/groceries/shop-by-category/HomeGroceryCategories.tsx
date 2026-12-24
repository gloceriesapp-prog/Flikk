import { ScrollView } from 'react-native';
import { useQueries } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../../navigation/types';
import { useLanguageRender } from '../../../../features/language/translate';
import { useLocationStore } from '../../../../store/useLocationStore';
import { subCategoriesQuery } from '../../../category-detail/useRealCategoryDetail';
import { CARD_ROW, CategoryPromoCard } from './GroceryCategoryCards';
import { useCategorySections } from '../../../../components/CategorySections/useCategorySections';
import { groceryCard, groceryCategories } from './groceryPages';

// Grocery tab: the grocery categories as promo cards, at admin's categories slot.
// Counts and photos come from the same sidebar responses the pages use, so a
// card's number matches what its page shows; empty pages are left out.
export function HomeGroceryCategories() {
  useLanguageRender();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const location = useLocationStore(state => state.location);
  const categories = groceryCategories(useCategorySections().data);
  const cards = useQueries({
    queries: categories.map(category => subCategoriesQuery(category.id, location)),
    combine: results => categories.map((category, index) => groceryCard(category, results[index]?.data)).filter(card => card.count !== 0),
  });
  if (!cards.length) return null;
  return <ScrollView testID="home-grocery-categories" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[CARD_ROW, { paddingTop: 14 }]}>
    {cards.map((card, index) => <CategoryPromoCard key={card.id} index={index} title={card.title} count={card.count} imageUrl={card.imageUrl}
      onPress={() => navigation.navigate('CategoryDetail', { categoryId: card.id, label: card.title })} />)}
  </ScrollView>;
}
