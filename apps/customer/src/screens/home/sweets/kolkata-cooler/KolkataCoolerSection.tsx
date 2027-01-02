import { SectionHeadingAction } from '../../components/SectionViewAll';
import { SweetsShelfButton } from '../catalogue/SweetsShelfButton';
import { useSweetsShelfProducts } from '../catalogue/SweetsCatalogue';
import { SweetsProductShelf } from '../components/SweetsProductShelf';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../../features/language/translate';
import { CoolerSnowflake } from './ChilledSweetArtwork';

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
  const catalogueProducts = useSweetsShelfProducts('bengali');
  useLanguageRender();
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
      <SweetsProductShelf products={catalogueProducts} coloured />
      
      <SweetsShelfButton shelf="bengali" title="Kolkata Cooler" previewCount={24} />
    </LinearGradient>
  );
}
