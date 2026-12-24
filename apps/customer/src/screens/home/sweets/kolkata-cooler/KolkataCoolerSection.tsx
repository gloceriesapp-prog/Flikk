import { SectionHeadingAction } from '../../components/SectionViewAll';
import { SweetsShelfButton } from '../catalogue/SweetsShelfButton';
import { CatalogueSweetImage, CatalogueSweetButton, useSweetsShelf } from '../catalogue/SweetsCatalogue';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../../features/language/translate';
import { CoolerSnowflake } from './ChilledSweetArtwork';
import { KOLKATA_PREVIEW_PRODUCTS, type CoolerSample } from './data';

function CoolerPreviewCard({ product, width }: { product: CoolerSample; width: number }) {
  return (
    <View
      testID={product.id}
      style={{
        width,
        backgroundColor: '#FFFFFF',
        borderTopLeftRadius: width / 2,
        borderTopRightRadius: width / 2,
        borderBottomLeftRadius: 19,
        borderBottomRightRadius: 19,
        padding: 8,
        paddingTop: 8,
        alignItems: 'center',
      }}
    >
      <View
        style={{
          width: '100%',
          aspectRatio: 1.3,
          backgroundColor: '#EFF7FF',
          borderTopLeftRadius: width / 2,
          borderTopRightRadius: width / 2,
          borderBottomLeftRadius: 18,
          borderBottomRightRadius: 18,
          overflow: 'hidden',
        }}
      >
        <CatalogueSweetImage id={product.id} />
      </View>
      <View
        style={{
          marginTop: 6,
          backgroundColor: '#E0F1FF',
          borderRadius: 7,
          paddingHorizontal: 7,
          paddingVertical: 3,
        }}
      >
        <Text className="text-[10px] font-bold text-[#075888]">{translateCopy('CHILLED')}</Text>
      </View>
      <Text
        numberOfLines={2}
        className="mt-2 text-center text-[14px] font-bold leading-[18px] text-[#201D19]"
        style={{ minHeight: 36 }}
      >
        {translateCopy(product.name)}
      </Text>
      <View
        className="mt-1 w-full flex-row items-center justify-between"
        style={{ gap: 4, paddingHorizontal: 2 }}
      >
        <Text testID={`${product.id}-price`} className="text-[17px] font-bold text-[#201D19]">
          ₹{product.price}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${product.name}, change pack, 1 kilogram`}
          hitSlop={5}
          style={{
            minHeight: 30,
            paddingHorizontal: 7,
            borderWidth: 1,
            borderColor: '#8A857D',
            borderRadius: 10,
            justifyContent: 'center',
          }}
        >
          <Text className="text-[12px] font-semibold text-[#57534C]">1 kg</Text>
        </Pressable>
      </View>
      <CatalogueSweetButton productId={product.id} accessibilityRole="button"
        style={{
          marginTop: 10,
          marginBottom: 2,
          minWidth: 60,
          minHeight: 34,
          borderWidth: 1.3,
          borderColor: '#A51F3D',
          backgroundColor: '#FFFFFF',
          borderRadius: 12,
          justifyContent: 'center',
          alignItems: 'center',
          paddingHorizontal: 12,
        }}
      >
        <Text className="text-[14px] font-bold text-white">{translateCopy('Add')}</Text>
      </CatalogueSweetButton>
    </View>
  );
}

const snow = [
  [4, 13, 0.7],
  [12, 1, 0.7],
  [24, 18, 0.5],
  [45, 7, 0.5],
  [57, 7, 0.65],
  [68, 25, 0.5],
  [91, 14, 0.6],
  [97, 51, 0.5],
  [8, 41, 0.5],
  [15, 29, 0.55],
  [72, 35, 0.45],
  [38, 20, 0.6],
];
export function KolkataCoolerSection() {
  const catalogueProducts = useSweetsShelf('bengali', KOLKATA_PREVIEW_PRODUCTS, 24);
  useLanguageRender();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(166, Math.floor((width - 44) / 2.55));
  return (
    <LinearGradient
      testID="sweets-kolkata-cooler"
      colors={['#0B74B2', '#58B3E6', '#D6F1FF']}
      locations={[0, 0.58, 1]}
      style={{ paddingTop: 24, paddingBottom: 18, marginBottom: 28, overflow: 'hidden' }}
    >
      <Svg
        pointerEvents="none"
        accessible={false}
        width="100%"
        height="100%"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={{ position: 'absolute', top: 0, left: 0 }}
      >
        {snow.map(([cx, cy, opacity], i) => (
          <Circle
            key={i}
            cx={cx}
            cy={cy}
            r={i % 3 === 0 ? 0.65 : 0.4}
            fill="#FFFFFF"
            opacity={opacity}
          />
        ))}
      </Svg>
      <View className="mb-5 px-4">
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <Text
            accessibilityRole="header"
            className="text-[27px] font-bold leading-[33px] text-white"
          >
            {translateCopy('Kolkata Cooler')}
          </Text>
          <CoolerSnowflake />
        </View>
        <Text className="mt-2 text-[14px] font-medium leading-[19px] text-[#E8F5FF]">
          {translateCopy('Soft, spongy, served chilled')}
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
          <CoolerPreviewCard key={product.id} product={product} width={cardWidth} />
        ))}
      </ScrollView>
      
      <SweetsShelfButton shelf="bengali" title="Kolkata Cooler" previewCount={24} />
    </LinearGradient>
  );
}
