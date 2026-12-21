import { SectionHeadingAction } from '../../components/SectionViewAll';
import { SweetsShelfButton } from '../catalogue/SweetsShelfButton';
import { CatalogueSweetImage, CatalogueSweetButton, useSweetsShelf } from '../catalogue/SweetsCatalogue';
import { useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../../features/language/translate';
import { CrunchFooterArt } from './CrunchFooterArt';
import { PacketBackground } from './CrunchArtwork';
import { CRUNCH_PACKS, CRUNCH_PREVIEW_PRODUCTS, type CrunchSample } from './data';

function CrunchPreviewCard({ product, width }: { product: CrunchSample; width: number }) {
  const [packIndex, setPackIndex] = useState(0);
  const [height, setHeight] = useState(260);
  const grams = CRUNCH_PACKS[packIndex];
  return (
    <View
      testID={product.id}
      style={{ width, padding: 9, paddingTop: 17, paddingBottom: 12 }}
      onLayout={(event) => {
        const next = Math.ceil(event.nativeEvent.layout.height);
        if (next > 0) setHeight((old) => (old === next ? old : next));
      }}
    >
      <PacketBackground width={width} height={height} />
      <View style={{ width: '80%', aspectRatio: 1.2, alignSelf: 'center' }}>
        <CatalogueSweetImage id={product.id} />
      </View>
      <Text
        numberOfLines={2}
        className="mt-1 text-[15px] font-bold leading-[19px] text-[#37230F]"
        style={{ minHeight: 38 }}
      >
        {translateCopy(product.name)}
      </Text>
      <View className="mt-1 flex-row items-center justify-between" style={{ gap: 4 }}>
        <Text testID={`${product.id}-price`} className="text-[17px] font-bold text-[#37230F]">
          ₹{product.price}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${product.name}, change pack, ${grams} grams`}
          onPress={() => setPackIndex((index) => (index + 1) % CRUNCH_PACKS.length)}
          hitSlop={5}
          style={{
            minHeight: 30,
            borderWidth: 1,
            borderColor: '#8F7B5E',
            borderRadius: 9,
            paddingHorizontal: 6,
            justifyContent: 'center',
          }}
        >
          <Text className="text-[12px] font-semibold text-[#65543C]">
            {grams === 1000 ? '1kg' : `${grams}g`}
          </Text>
        </Pressable>
      </View>
      <CatalogueSweetButton productId={product.id} accessibilityRole="button"
        style={{
          marginTop: 10,
          alignSelf: 'flex-start',
          minWidth: 58,
          minHeight: 34,
          borderWidth: 1.3,
          borderColor: '#A51F3D',
          borderRadius: 12,
          backgroundColor: '#FFFFFF',
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 12,
        }}
      >
        <Text className="text-[14px] font-bold text-white">{translateCopy('Add')}</Text>
      </CatalogueSweetButton>
    </View>
  );
}

export function CrunchCornerSection() {
  const catalogueProducts = useSweetsShelf('namkeen', CRUNCH_PREVIEW_PRODUCTS, 24);
  useLanguageRender();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(188, Math.floor((width - 44) / 2.2));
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
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12, alignItems: 'flex-start' }}
        snapToInterval={cardWidth + 12}
        decelerationRate="fast"
      >
        {catalogueProducts.map((product) => (
          <CrunchPreviewCard key={product.id} product={product} width={cardWidth} />
        ))}
      </ScrollView>
      
      <CrunchFooterArt />
      <SweetsShelfButton shelf="namkeen" title="Crunch Corner" previewCount={24} />
    </View>
  );
}
