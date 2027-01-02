import { SectionHeadingAction } from '../../components/SectionViewAll';
import { SweetsShelfButton } from '../catalogue/SweetsShelfButton';
import { useSweetsShelfProducts } from '../catalogue/SweetsCatalogue';
import { SweetsProductShelf } from '../components/SweetsProductShelf';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../../features/language/translate';

export function KajuRoyaleSection() {
  const catalogueProducts = useSweetsShelfProducts('kaju');
  useLanguageRender();
  return (
    <LinearGradient
      testID="sweets-kaju-royale"
      colors={['#5D1020', '#8E1933']}
      style={{ paddingTop: 23, paddingBottom: 18, marginBottom: 28 }}
    >
      <View className="mb-4 px-4">
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
        <Text className="text-[25px] font-bold leading-[30px] text-[#FFD353]">
          {translateCopy('Kaju Royale')}
        </Text>
        <View className="mt-1 flex-row items-center justify-between" style={{ gap: 8 }}>
          <Text className="flex-1 text-[13px] font-medium leading-[18px] text-[#F5DBDF]">
            {translateCopy('Cashew classics, handmade')}
          </Text>
        </View>
      </View>
          <SectionHeadingAction />
        </View>
      </View>
        <SweetsProductShelf products={catalogueProducts} coloured />

      
      <SweetsShelfButton shelf="kaju" title="Kaju Royale" previewCount={24} />
    </LinearGradient>
  );
}
