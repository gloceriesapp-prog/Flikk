import { translateUI, useLanguageRender } from '../../../../features/language/translate';
import { Pressable, View } from 'react-native';
import { CategoryTileContent } from '../../../../components/CategorySections/CategoryTileContent';
import type { HomeContentItem } from '../../content/contracts';

interface Props {
  items: HomeContentItem[];
  imageForItem: (item: HomeContentItem) => string | undefined;
  onOpen: (item: HomeContentItem) => void;
}
const GAP = 8;

// Match CategorySectionGroup: four equal cells, with gutters inside their
// widths. Partial rows stay left-aligned and rotation needs no measurement.
export function GroceryCategoryGrid({ items, imageForItem, onOpen }: Props) {
  useLanguageRender();
  return <View className="px-4">
    <View className="flex-row flex-wrap" style={{ marginHorizontal: -GAP / 2 }}>
      {items.map(item => <View key={item.id} testID="grocery-category-cell"
        style={{ width: '25%', paddingHorizontal: GAP / 2, paddingBottom: 20 }}>
        <Pressable accessibilityRole="button"
          accessibilityLabel={translateUI('ui.534dd7d583096a14', { value1: item.title }, 'Shop {value1}')}
          onPress={() => onOpen(item)} className="w-full active:opacity-80">
          <CategoryTileContent title={item.title} imageUrl={imageForItem(item)} />
        </Pressable>
      </View>)}
    </View>
  </View>;
}
