import { View, useWindowDimensions } from 'react-native';
import { useDeliveryEstimateMinutes } from '../../../api/deliverySettings';
import { LoopCarousel } from './LoopCarousel';
import { PromoCardView } from './PromoCardView';
import type { PromoCard } from './promoCards';

// Promo cards (Fresh under its header, Meat after Prawns & Crab) in the shared sliding row.
export function PromoCarousel({ cards, onOrder }: { cards: PromoCard[]; onOrder: (card: PromoCard) => void }) {
  const minutes = useDeliveryEstimateMinutes();
  const { fontScale } = useWindowDimensions();
  // Reserve three title lines, two delivery lines and a complete CTA.
  const minCardHeight = cards.some(card => card.kind === 'group') ? Math.ceil(122 * fontScale + 60) : 0;
  if (!cards.length) return null;
  return <View testID="promo-carousel" style={{ paddingTop: 8, paddingBottom: 8 }}>
    <LoopCarousel minCardHeight={minCardHeight} items={cards} renderCard={(card, size) => <PromoCardView card={card} {...size} minutes={minutes} onOrder={onOrder} />} />
  </View>;
}
