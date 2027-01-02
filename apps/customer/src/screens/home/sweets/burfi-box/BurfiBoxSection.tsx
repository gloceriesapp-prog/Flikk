import { SectionHeadingAction } from '../../components/SectionViewAll';
import { SweetsShelfButton } from '../catalogue/SweetsShelfButton';
import { useSweetsShelfProducts } from '../catalogue/SweetsCatalogue';
import { SweetsMainProductGrid } from '../components/SweetsMainProductGrid';
import { View } from 'react-native';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../../features/language/translate';

function BurfiBoxGrid() {
  const products = useSweetsShelfProducts('burfi', 6);
  return <SweetsMainProductGrid products={products} testID="burfi-box-grid" cardPrefix="burfi" />;
}

export function BurfiBoxSection() {
  useLanguageRender();
  return (
    <View
      testID="sweets-burfi-box"
      style={{ backgroundColor: '#FFF8EF', paddingTop: 24, paddingBottom: 20, marginBottom: 28 }}
    >
      <View className="mb-4 px-4">
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          accessibilityRole="header"
          className="text-[28px] font-bold leading-[34px] text-[#6D1423]"
        >
          {translateCopy('The Burfi Box')}
        </Text>
        <View className="mt-1 flex-row items-center justify-between" style={{ gap: 8 }}>
          <Text className="flex-1 text-[14px] font-medium leading-[19px] text-[#7D6B58]">
            {translateCopy('Pick a square, any square')}
          </Text>
        </View>
      </View>
          <SectionHeadingAction />
        </View>
      </View>
      <BurfiBoxGrid />
      <SweetsShelfButton shelf="burfi" title="The Burfi Box" previewCount={6} />
    </View>
  );
}
