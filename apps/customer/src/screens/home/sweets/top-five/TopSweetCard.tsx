import { CatalogueSweetImage, CatalogueSweetButton } from '../catalogue/SweetsCatalogue';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { SweetSignatureRibbon } from '../components/SweetSignatureRibbon';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../../features/language/translate';
import { TOP_SWEET_PACKS, type TopSweetPreview } from './data';

export function TopSweetCard({
  product,
  rank,
  width,
}: {
  product: TopSweetPreview;
  rank: number;
  width: number;
}) {
  useLanguageRender();
  const [packIndex, setPackIndex] = useState(0);
  return (
    <View style={{ width: width + 28, paddingLeft: 28, paddingBottom: 8 }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, bottom: 6 }}>
        <Text
          testID={`top-sweet-rank-${rank}`}
          className="font-extrabold"
          style={{ fontSize: 72, lineHeight: 82, color: '#E8B947', opacity: 0.42 }}
        >
          {rank}
        </Text>
      </View>
      <View
        testID={product.id}
        style={{
          width,
          backgroundColor: '#FFFFFF',
          borderWidth: 1,
          borderColor: '#EEDDCA',
          borderRadius: 20,
          padding: 8,
          paddingBottom: 10,
        }}
      >
        <View
          style={{
            width: '100%',
            aspectRatio: 1.16,
            borderTopLeftRadius: width / 2,
            borderTopRightRadius: width / 2,
            borderBottomLeftRadius: 17,
            borderBottomRightRadius: 17,
            backgroundColor: '#FFF0D9',
            borderWidth: 1,
            borderColor: '#EFCB83',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <CatalogueSweetImage id={product.id} />
        </View>
        <SweetSignatureRibbon label={product.ribbon} gold={rank !== 1} />
        <CatalogueSweetButton productId={product.id} accessibilityRole="button"
          style={{
            marginTop: -18,
            alignSelf: 'center',
            minWidth: 86,
            minHeight: 36,
            borderWidth: 1.3,
            borderColor: '#A51F3D',
            borderRadius: 15,
            backgroundColor: '#FFFFFF',
            justifyContent: 'center',
            alignItems: 'center',
            paddingHorizontal: 14,
          }}
        >
          <Text className="text-[14px] font-bold text-white">{translateCopy('ADD')}</Text>
        </CatalogueSweetButton>
        <Text
          numberOfLines={2}
          className="mt-2 text-[14px] font-bold leading-[18px] text-[#241D18]"
          style={{ minHeight: 36 }}
        >
          {translateCopy(product.name)}
        </Text>
        <View
          accessibilityRole="radiogroup"
          className="mt-2 flex-row"
          style={{ backgroundColor: '#F5EDE2', borderRadius: 11, padding: 3 }}
        >
          {TOP_SWEET_PACKS.map((weight, index) => (
            <Pressable
              key={weight}
              accessibilityRole="radio"
              accessibilityState={{ checked: index === packIndex }}
              accessibilityLabel={`${product.name}, ${weight} grams`}
              onPress={() => setPackIndex(index)}
              style={{
                flex: 1,
                minHeight: 30,
                borderRadius: 8,
                backgroundColor: index === packIndex ? '#FFFFFF' : 'transparent',
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              <Text
                className="text-[12px] font-bold"
                style={{ color: index === packIndex ? '#A51F3D' : '#897B68' }}
              >
                {weight === 1000 ? '1kg' : `${weight}g`}
              </Text>
            </Pressable>
          ))}
        </View>
        <View className="mt-2 flex-row flex-wrap items-baseline justify-between" style={{ gap: 4 }}>
          <Text testID={`${product.id}-price`} className="text-[18px] font-bold text-[#241D18]">
            ₹{product.price}
          </Text>
          <Text className="text-[11px] font-medium text-[#958777]">
            ₹{Number((product.price / 10).toFixed(2))}/100g
          </Text>
        </View>
        <Text className="mt-2 text-[11px] font-semibold text-[#8C7761]">
          {translateCopy('Parivar selection')}
        </Text>
      </View>
    </View>
  );
}
