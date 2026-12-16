import { View } from 'react-native';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { CATEGORY_PREVIEW_PRICES } from './categoryPreviewPrices';
import { translateCopy, useLanguageRender } from '../../../../features/language/translate';
import { SWEETS_CATEGORIES, type SweetsCategoryId } from '../sweetsCategories';
import { SweetsCategoryCard } from './SweetsCategoryCard';

export function SweetsCategoryGrid({
  selected,
  onSelect,
  imageUrls,
  placeholderImageUrl,
  startingPrices,
  previewPrices = false,
}: {
  selected: SweetsCategoryId | null;
  previewPrices?: boolean;
  onSelect: (id: SweetsCategoryId | null) => void;
  placeholderImageUrl?: string;
  startingPrices?: Partial<Record<SweetsCategoryId, number>>;
  imageUrls?: Partial<Record<SweetsCategoryId, string>>;
}) {
  useLanguageRender();
  return (
    <View
      testID="sweets-categories"
      accessibilityRole="tablist"
      style={{
        backgroundColor: '#FFFFFF',
        paddingHorizontal: 12,
        paddingTop: 12,
        paddingBottom: 24,
      }}
    >
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 20 }}>
        {SWEETS_CATEGORIES.map((category) => (
          <View
            key={category.id}
            testID={`sweet-category-tile-${category.id}`}
            style={{ width: '33.333333%', paddingHorizontal: 5 }}
          >
            <SweetsCategoryCard
              id={category.id}
              title={category.title}
              startingPrice={
                previewPrices ? CATEGORY_PREVIEW_PRICES[category.id] : startingPrices?.[category.id]
              }
              imageUrl={imageUrls?.[category.id] || placeholderImageUrl}
              selected={selected === category.id}
              onPress={() => onSelect(selected === category.id ? null : category.id)}
            />
          </View>
        ))}
      </View>
      {previewPrices && (
        <Text style={{ marginTop: 14, textAlign: 'center', color: '#966778', fontSize: 10 }}>
          {translateCopy('Preview prices · for design only')}
        </Text>
      )}
    </View>
  );
}
