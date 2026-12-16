import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../features/language/translate';
import { SweetIllustration } from '../components/SweetIllustration';
import type { FeaturedSweetItem } from './types';
import { sweetsPalette } from '../sweetsPalette';
import { CrunchArtwork } from '../crunch-corner/CrunchArtwork';

export function FeaturedSweetCard({
  category,
  width,
  index,
  selected,
  onPress,
}: {
  category: FeaturedSweetItem;
  width: number;
  index: number;
  selected: boolean;
  onPress: () => void;
}) {
  const height = Math.round(width * 1.02) + 40;
  const artHeight = height - 40;
  // Sloped crowns and asymmetric corners echo the illustrated promo cards.
  const outline = `M1 22Q1 6 18 7L${width - 20} 2Q${width - 1} 1 ${width - 1} 20V${height - 19}Q${width - 1} ${height - 1} ${width - 19} ${height - 1}H19Q1 ${height - 1} 1 ${height - 19}Z`;
  return (
    <Pressable
      testID={`featured-sweet-${category.id}`}
      accessibilityRole="button"
      accessibilityLabel={translateCopy(category.title)}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        width,
        height,
        transform: [{ rotate: index % 3 === 0 ? '-2deg' : index % 3 === 2 ? '1.5deg' : '0deg' }],
      }}
    >
      <Svg
        pointerEvents="none"
        accessible={false}
        width={width}
        height={height}
        style={{ position: 'absolute', left: 0, top: 0 }}
      >
        <Path
          d={outline}
          fill="#FFFEFA"
          stroke={selected ? sweetsPalette.ink : sweetsPalette.border}
          strokeWidth={selected ? 2 : 0.7}
        />
        <Path
          d={`M1 ${artHeight}H${width - 1}V${height - 19}Q${width - 1} ${height - 1} ${width - 19} ${height - 1}H19Q1 ${height - 1} 1 ${height - 19}Z`}
          fill={sweetsPalette.cardLabel}
        />
        <Path d={`M8 ${artHeight}H${width - 8}`} stroke={sweetsPalette.border} strokeWidth={0.6} />
      </Svg>
      <View
        style={{ height: artHeight, paddingTop: 9, alignItems: 'center', justifyContent: 'center' }}
      >
        {category.artwork === 'namkeen' ? (
          <View style={{ width: '90%', height: '90%' }}>
            <CrunchArtwork />
          </View>
        ) : (
          <SweetIllustration kind={category.artwork} size={Math.round(width * 0.9)} />
        )}
      </View>
      <View
        style={{
          height: 40,
          paddingHorizontal: 5,
          paddingBottom: 2,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text
          numberOfLines={2}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
          className="text-center text-[13px] font-bold leading-[15px] text-[#68192D]"
        >
          {translateCopy(category.title)}
        </Text>
      </View>
    </Pressable>
  );
}
