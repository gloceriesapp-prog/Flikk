import { SectionHeadingAction } from '../../components/SectionViewAll';
import { SweetsShelfButton } from '../catalogue/SweetsShelfButton';
import { useSweetsShelfProducts } from '../catalogue/SweetsCatalogue';
import { SweetsProductShelf } from '../components/SweetsProductShelf';
import { View } from 'react-native';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../../features/language/translate';
import { CrunchFooterArt } from './CrunchFooterArt';

export function CrunchCornerSection() {
  const catalogueProducts = useSweetsShelfProducts('namkeen');
  useLanguageRender();
  return (
    <View
      testID="sweets-crunch-corner"
      style={{ backgroundColor: '#EAD5AB', paddingTop: 24, marginBottom: 28 }}
    >
      <View className="mb-5 px-4">
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          accessibilityRole="header"
          className="text-[27px] font-bold leading-[33px] text-[#3D260F]"
        >
          {translateCopy('Crunch Corner')}
        </Text>
        <Text className="mt-2 text-[14px] font-medium leading-[19px] text-[#705034]">
          {translateCopy('Because sweet needs salty')}
        </Text>
      </View>
          <SectionHeadingAction />
        </View>
      </View>
      <SweetsProductShelf products={catalogueProducts} coloured />
      
      <CrunchFooterArt />
      <SweetsShelfButton shelf="namkeen" title="Crunch Corner" previewCount={24} />
    </View>
  );
}
