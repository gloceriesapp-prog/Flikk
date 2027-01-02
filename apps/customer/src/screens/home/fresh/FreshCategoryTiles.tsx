import { useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../navigation/types';
import { freshTabTitle, type FreshTabImages, type FreshTabs } from '../content/contracts';
import { TallCard, tallCardSize } from '../sliding-banners/TallCard';
import { CardScroller } from '../sliding-banners/TallCardRow';
import type { FreshProduceMode } from './freshProduceSections';
import { useFreshGroups } from './useFreshGroups';

const COLOURS: Record<FreshProduceMode, [string, string]> = {
  everyday: ['#48A85A', '#1F6B38'],
  fruits: ['#FF9F43', '#D4590A'],
  village: ['#B9825A', '#7A4A2A'],
};

// Vegetables and Fruits open their catalogue pages; Village Fresh opens the
// curated section. A card with nothing in the delivery area is hidden. A tall
// card row saved in admin for this tab takes their place (useSlidingBanners).
export function FreshCategoryTiles({ titles, images, village }: {
  titles?: FreshTabs; images?: FreshTabImages;
  village?: { sectionId: string; imageUrl?: string };
}) {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { width } = useWindowDimensions();
  const fresh = useFreshGroups();
  const cards = [
    ...fresh.groups.filter(group => group.count !== 0).map(group => ({ key: group.key as FreshProduceMode, imageUrl: images?.[group.key] || group.imageUrl,
      onPress: () => navigation.navigate('FreshGroup', { group: group.key }) })),
    ...(village ? [{ key: 'village' as FreshProduceMode, imageUrl: images?.village || village.imageUrl,
      onPress: () => navigation.navigate('HomeContentCollection', { tabKey: 'fresh', sectionId: village.sectionId }) }] : []),
  ];
  if (!cards.length) return null;
  const size = tallCardSize(width);
  return <CardScroller testID="fresh-category-cards" count={cards.length}>
    {cards.map(card => (
      <TallCard key={card.key} testID={`fresh-group-${card.key}`} width={size.width} height={size.height}
        card={{ title: freshTabTitle(titles, card.key), imageUrl: card.imageUrl ?? '', bgFrom: COLOURS[card.key][0], bgTo: COLOURS[card.key][1] }}
        onPress={card.onPress} />
    ))}
  </CardScroller>;
}
