import { useCallback, useMemo } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../navigation/types';
import { useDeliveryEstimateMinutes } from '../../../api/deliverySettings';
import { translateCopy } from '../../../features/language/translate';
import { useDealsProducts } from '../sections/useDealsProducts';
import { LoopCarousel } from '../promo-carousel/LoopCarousel';
import { DealCard } from './DealCard';
import { DealsHeader, DealsStripes } from './DealsHeader';
import { dealCardItems } from './dealCards';
import { DEAL_CARD_SHAPE } from './dealsShowcaseLayout';

// Home, under the category cards: a striped header band and a sliding row of
// tall deal cards from the live deals feed. A card opens all the deals.
// Hidden while there are no discounted products with photos nearby.
export function DealsShowcaseSection() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const minutes = useDeliveryEstimateMinutes();
  const { data } = useDealsProducts();
  const items = useMemo(() => dealCardItems(data ?? []), [data]);
  const order = useMemo(() => new Map(items.map((item, index) => [item.key, index])), [items]);
  const openDeals = useCallback(() => navigation.navigate('HomeSectionCollection', { title: translateCopy("Today's best deals"), products: data ?? [], showDiscountBadge: true }), [navigation, data]);
  if (!items.length) return null;
  return <View testID="home-deals-showcase" style={{ paddingBottom: 16 }}>
    <DealsStripes />
    <DealsHeader minutes={minutes} />
    <LoopCarousel items={items} shape={DEAL_CARD_SHAPE}
      renderCard={(item, size) => <DealCard item={item} index={order.get(item.key) ?? 0} {...size} onPress={openDeals} />} />
  </View>;
}
