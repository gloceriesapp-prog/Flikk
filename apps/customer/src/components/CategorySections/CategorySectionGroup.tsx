import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { SectionTitle, SECTION_TITLE_TEXT_CLASS } from '../../screens/home/components/SectionTitle';
import { ANDROID_SECTION_HEADING } from '../../theme/typography';
import { View } from 'react-native';
import { CategoryTile } from './CategoryTile';
import type { RemoteCategorySection } from './useCategorySections';

interface Props {
  section: RemoteCategorySection;
  homeOnly?: boolean;
  onSeeAll?: () => void;
  onPressCategory?: React.ComponentProps<typeof CategoryTile>['onPress'];
}

// Exactly 4 columns, guaranteed — each cell is a true 25% width (not
// 23%+margin, which summed to just over 100% once floating-point rounding
// hit all 4 columns in a full row and made Yoga wrap the 4th tile early,
// same bug as category-tab/components/SubCategoryGrid.tsx's own note). The
// visual gap comes from equal padding on every cell plus a matching
// negative margin on the row, not from arithmetic that has to land on
// exactly 100%. Also fixes the older justify-between issue this replaced —
// a partial row (1-3 items) still packs left instead of stretching to the
// row's two edges.
// Tight gap and a narrower gutter so 4 tiles get as much width as possible.
const GAP = 8;

export function CategorySectionGroup({ section, homeOnly = false, onSeeAll, onPressCategory }: Props) {
  return (
    <View className={homeOnly ? "px-4" : "px-4 pt-8"}>
      {/* Same visual spec as home/components/SectionTitle, kept inline (no
          px-5) because this wrapper already owns the px-4 gutter the grid's
          negative-margin math bleeds into. */}
      <View className={homeOnly ? "-mx-4" : undefined}>{homeOnly ? <SectionTitle onSeeAll={onSeeAll}>{section.name}</SectionTitle> : <Text accessibilityRole="header" className={`mb-4 px-1 ${SECTION_TITLE_TEXT_CLASS}`} style={ANDROID_SECTION_HEADING}>{section.name}</Text>}</View>
      <View className="flex-row flex-wrap" style={{ marginHorizontal: -GAP / 2 }}>
        {section.categories.map((item) => (
          <View key={item.id} style={{ width: '25%', paddingHorizontal: GAP / 2, paddingBottom: 20 }}>
            <CategoryTile category={item} onPress={onPressCategory} />
          </View>
        ))}
      </View>
    </View>
  );
}
