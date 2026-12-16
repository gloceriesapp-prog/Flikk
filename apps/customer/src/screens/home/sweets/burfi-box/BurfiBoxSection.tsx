import { SectionHeadingAction } from '../../components/SectionViewAll';
import { SweetsShelfButton } from '../catalogue/SweetsShelfButton';
import { CatalogueSweetImage, CatalogueSweetButton, useSweetsShelf } from '../catalogue/SweetsCatalogue';
import { View } from 'react-native';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../../features/language/translate';
import { BURFI_PREVIEW_PRODUCTS } from './data';

function BurfiBoxGrid() {
  const catalogueProducts = useSweetsShelf('burfi', BURFI_PREVIEW_PRODUCTS, 6);
  return (
    <View
      testID="burfi-box-grid"
      style={{ marginHorizontal: 16, padding: 7, backgroundColor: '#613018', borderRadius: 25 }}
    >
      <View className="flex-row flex-wrap" style={{ marginHorizontal: -3, rowGap: 7 }}>
        {catalogueProducts.map((product) => (
          <View
            key={product.id}
            testID={product.id}
            style={{ width: '33.333333%', paddingHorizontal: 3 }}
          >
            <View
              style={{ backgroundColor: '#FFF8EF', borderRadius: 16, padding: 6, paddingBottom: 8 }}
            >
              <View
                style={{
                  width: '100%',
                  aspectRatio: 1.08,
                  borderRadius: 12,
                  backgroundColor: '#F7E4CB',
                }}
              >
                <CatalogueSweetImage id={product.id} />
              </View>
              <Text
                numberOfLines={2}
                className="mt-1 text-center text-[12px] font-bold leading-[15px] text-[#241D18]"
                style={{ minHeight: 30 }}
              >
                {translateCopy(product.name)}
              </Text>
              <View className="mt-2 flex-row flex-wrap items-baseline justify-center">
                <Text className="text-[14px] font-bold text-[#241D18]">₹{product.price}</Text>
                <Text className="text-[11px] font-medium text-[#958777]"> /1 kg</Text>
              </View>
              <CatalogueSweetButton productId={product.id} accessibilityRole="button"
                style={{
                  marginTop: 8,
                  minHeight: 34,
                  width: '100%',
                  backgroundColor: '#FFFFFF',
                  borderWidth: 1.2,
                  borderColor: '#A51F3D',
                  borderRadius: 14,
                  justifyContent: 'center',
                  alignItems: 'center',
                }}
              >
                <Text className="text-[12px] font-bold text-white">{translateCopy('ADD')}</Text>
              </CatalogueSweetButton>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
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
