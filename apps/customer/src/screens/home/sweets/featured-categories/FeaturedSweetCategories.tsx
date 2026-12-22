import { View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useLanguageRender } from '../../../../features/language/translate';
import { sweetsPalette } from '../sweetsPalette';
import { SWEETS_CATEGORIES } from '../sweetsCategories';
import type { FeaturedSweetItem } from './types';
import { FeaturedSweetCard } from './FeaturedSweetCard';

const DEFAULT_ITEMS = SWEETS_CATEGORIES.map((item) => ({
  id: item.id,
  title: item.title,
  artwork: item.id,
}));

// This block alone continues the welcome banner's pink. Every following
// shelf keeps its existing background, and the brand footer remains last.
export function FeaturedSweetCategories({
  selected,
  onSelect,
  items = DEFAULT_ITEMS,
}: {
  selected: string | null;
  onSelect: (id: string | null) => void;
  items?: readonly FeaturedSweetItem[];
}) {
  useLanguageRender();
  const color = sweetsPalette.background;
  const { width } = useWindowDimensions();
  const cardWidth = Math.floor((width - 32 - 20) / 3);
  return (
    <View
      testID="sweets-featured-categories"
      style={{
        backgroundColor: color,
        paddingHorizontal: 16,
        paddingTop: 15,
        paddingBottom: 22,
        overflow: 'hidden',
      }}
    >
      <Svg
        pointerEvents="none"
        accessible={false}
        width="100%"
        height={190}
        viewBox="0 0 400 190"
        preserveAspectRatio="xMidYMid slice"
        style={{ position: 'absolute', top: -10, left: 0 }}
      >
        <Circle cx={350} cy={70} r={75} fill="#D67C9D" opacity={0.11} />
        <Circle cx={350} cy={70} r={48} fill="#FFF5F8" opacity={0.09} />
        <Path
          d="M18 25L21 18L24 25L31 28L24 31L21 38L18 31L11 28Z M371 155L373 150L375 155L380 157L375 159L373 164L371 159L366 157Z"
          fill="#FFFFFF"
          opacity={0.55}
        />
      </Svg>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 14 }}>
        {items.map((category, index) => (
          <FeaturedSweetCard
            key={category.id}
            category={category}
            index={index}
            width={cardWidth}
            selected={selected === category.id}
            onPress={() => onSelect(selected === category.id ? null : category.id)}
          />
        ))}
      </View>
    </View>
  );
}
