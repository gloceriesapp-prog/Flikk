import { useCallback, useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../navigation/types';
import { useCategorySections } from '../../../components/CategorySections/useCategorySections';
import { CATEGORY_CARD, CATEGORY_CARD_TINTS } from './categoryCardLayout';
import { CategoryCard } from './CategoryCard';
import { categoryCardItems, type CategoryCardItem } from './categoryCards';

// Home, under the bento grid: a sideways row of category cards. Each opens
// its category. Hidden until categories with photos have loaded.
export function CategoryCardRow() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { data } = useCategorySections();
  const items = useMemo(() => categoryCardItems(data), [data]);
  const open = useCallback((item: CategoryCardItem) => navigation.navigate('CategoryDetail', { categoryId: item.id, label: item.name }), [navigation]);
  if (!items.length) return null;
  return <View testID="home-category-cards" className="bg-white" style={{ paddingTop: 12, paddingBottom: 8 }}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast"
      snapToInterval={CATEGORY_CARD.width + CATEGORY_CARD.gap} snapToAlignment="start"
      contentContainerStyle={{ paddingHorizontal: CATEGORY_CARD.inset, gap: CATEGORY_CARD.gap }}>
      {items.map((item, index) => <CategoryCard key={item.id} item={item} tint={CATEGORY_CARD_TINTS[index % CATEGORY_CARD_TINTS.length]} onPress={open} />)}
    </ScrollView>
  </View>;
}
