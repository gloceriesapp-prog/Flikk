import { SectionHeadingAction } from '../../components/SectionViewAll';
import { SweetsShelfButton } from '../catalogue/SweetsShelfButton';
import { useSweetsShelfProducts } from '../catalogue/SweetsCatalogue';
import { SweetsProductShelf } from '../components/SweetsProductShelf';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../../features/language/translate';
import { JALEBI_SPIRAL } from './JalebiArtwork';

export function JalebiJunctionSection() {
  const catalogueProducts = useSweetsShelfProducts('jalebi');
  useLanguageRender();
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
      <SweetsProductShelf products={catalogueProducts} coloured />
      
      <SweetsShelfButton shelf="jalebi" title="Jalebi Junction" previewCount={24} />
    </LinearGradient>
  );
}
