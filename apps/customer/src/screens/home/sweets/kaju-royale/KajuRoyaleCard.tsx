import { CatalogueSweetImage, CatalogueSweetButton } from '../catalogue/SweetsCatalogue';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../../features/language/translate';
import { KAJU_PACKS, type KajuPreviewProduct } from './data';

export function KajuRoyaleCard({ product, width }: { product: KajuPreviewProduct; width: number }) {
  useLanguageRender();
  const [packIndex, setPackIndex] = useState(0);
  const pack = KAJU_PACKS[packIndex];
  return (
    <View
      testID={product.id}
      style={{
        width,
        borderRadius: 20,
        backgroundColor: '#FFFBF3',
        padding: 8,
        borderWidth: 1,
        borderColor: '#F1E4D2',
      }}
    >
      <View
        style={{
          width: '100%',
          aspectRatio: 1.05,
          borderRadius: 15,
          overflow: 'hidden',
          backgroundColor: '#FFF5E5',
        }}
      >
        <CatalogueSweetImage id={product.id} />
        {product.bestseller && (
          <View
            style={{
              position: 'absolute',
              left: 5,
              top: 5,
              backgroundColor: '#961D36',
              borderRadius: 7,
              paddingHorizontal: 6,
              paddingVertical: 4,
            }}
          >
            <Text className="text-[10px] font-bold text-white">{translateCopy('Bestseller')}</Text>
          </View>
        )}
      </View>
      <Text
        numberOfLines={2}
        className="mt-2 text-[15px] font-bold leading-[19px] text-[#211A15]"
        style={{ minHeight: 38 }}
      >
        {translateCopy(product.name)}
      </Text>
      <View className="mt-2 flex-row" style={{ gap: 4 }} accessibilityRole="radiogroup">
        {KAJU_PACKS.map((option, index) => (
          <Pressable
            key={option.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: packIndex === index }}
            accessibilityLabel={`${product.name}, ${option.label}`}
            onPress={() => setPackIndex(index)}
            style={{
              flex: 1,
              minHeight: 32,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderRadius: 9,
              borderColor: packIndex === index ? '#A51F3D' : '#E7D9CB',
              backgroundColor: packIndex === index ? '#FFF0F0' : '#FFFFFF',
            }}
          >
            <Text
              className="text-[11px] font-semibold"
              style={{ color: packIndex === index ? '#A51F3D' : '#635F59' }}
            >
              {option.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <View className="mt-2 flex-row items-center justify-between" style={{ gap: 4 }}>
        <Text testID={`${product.id}-price`} className="text-[18px] font-bold text-[#211A15]">
          ₹{product.price * pack.multiplier}
        </Text>
        <CatalogueSweetButton productId={product.id} accessibilityRole="button"
          style={{
            borderWidth: 1.2,
            borderColor: '#A51F3D',
            borderRadius: 12,
            minWidth: 54,
            minHeight: 34,
            paddingHorizontal: 10,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#FFFFFF',
          }}
        >
          <Text className="text-[14px] font-bold text-white">{translateCopy('Add')}</Text>
        </CatalogueSweetButton>
      </View>
    </View>
  );
}
