import { SectionHeadingAction } from '../../components/SectionViewAll';
import { SweetsShelfButton } from '../catalogue/SweetsShelfButton';
import { useSweetsShelfProducts } from '../catalogue/SweetsCatalogue';
import { SweetsProductShelf } from '../components/SweetsProductShelf';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../../features/language/translate';

const EDGE_COLOURS = ['#961D36', '#EAB640', '#269B72', '#D72F65'];
export function TopFiveSection() {
  const catalogueProducts = useSweetsShelfProducts('top', 5);
  useLanguageRender();
  return (
    <View
      testID="sweets-top-five"
      style={{ backgroundColor: '#FFFFFF', marginBottom: 24, paddingTop: 18 }}
    >
      <View className="mb-4 px-4">
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          accessibilityRole="header"
          className="text-[24px] font-bold leading-[29px] text-[#6D1423]"
        >
          {translateCopy('Parivar’s Top 5')}
        </Text>
        <Text className="mt-1 text-[14px] font-medium leading-[19px] text-[#7D6B58]">
          {translateCopy('The shop’s own must-tries')}
        </Text>
      </View>
          <SectionHeadingAction />
        </View>
      </View>
      <SweetsProductShelf products={catalogueProducts} />
      
      <Svg
        pointerEvents="none"
        accessible={false}
        width="100%"
        height={10}
        viewBox="0 0 400 10"
        preserveAspectRatio="none"
      >
        {Array.from({ length: 20 }, (_, i) => (
          <Path
            key={i}
            d={`M${i * 20} 0H${(i + 1) * 20}Q${i * 20 + 10} 18 ${i * 20} 0Z`}
            fill={EDGE_COLOURS[i % EDGE_COLOURS.length]}
          />
        ))}
      </Svg>
      <SweetsShelfButton shelf="top" title="Parivar’s Top 5" previewCount={5} />
    </View>
  );
}
