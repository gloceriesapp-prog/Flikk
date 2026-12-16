import { SectionHeadingAction } from '../../components/SectionViewAll';
import { SweetsShelfButton } from '../catalogue/SweetsShelfButton';
import { useSweetsShelf } from '../catalogue/SweetsCatalogue';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../../features/language/translate';
import { JALEBI_PREVIEW_PRODUCTS } from './data';
import { JalebiPreviewCard } from './JalebiPreviewCard';
import { JALEBI_SPIRAL } from './JalebiArtwork';

export function JalebiJunctionSection() {
  const catalogueProducts = useSweetsShelf('jalebi', JALEBI_PREVIEW_PRODUCTS, 24);
  useLanguageRender();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(174, Math.floor((width - 44) / 2.3));
  return (
    <LinearGradient
      testID="sweets-jalebi-junction"
      colors={['#FFAC18', '#FF8708']}
      style={{ paddingTop: 24, paddingBottom: 18, marginBottom: 28, overflow: 'hidden' }}
    >
      <Svg
        accessible={false}
        pointerEvents="none"
        width={128}
        height={128}
        viewBox="0 0 160 160"
        style={{ position: 'absolute', right: -10, top: 0, opacity: 0.32 }}
      >
        <Path
          d={JALEBI_SPIRAL}
          stroke="#FFF1CC"
          strokeWidth={14}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
      <View className="mb-5 px-4">
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          accessibilityRole="header"
          className="text-[27px] font-bold leading-[33px] text-white"
          style={{
            textShadowColor: 'rgba(152,68,0,0.30)',
            textShadowOffset: { width: 0, height: 2 },
            textShadowRadius: 0,
          }}
        >
          {translateCopy('Jalebi Junction')}
        </Text>
        <Text className="mt-2 text-[14px] font-semibold leading-[19px] text-[#38220F]">
          {translateCopy('Crisp, golden, dripping syrup')}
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
          <JalebiPreviewCard key={product.id} product={product} width={cardWidth} />
        ))}
      </ScrollView>
      
      <SweetsShelfButton shelf="jalebi" title="Jalebi Junction" previewCount={24} />
    </LinearGradient>
  );
}
