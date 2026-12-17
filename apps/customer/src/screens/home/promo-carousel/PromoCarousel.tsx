import { View } from 'react-native';
import { useDeliveryEstimateMinutes } from '../../../api/deliverySettings';
import { LoopCarousel } from './LoopCarousel';
import { PromoCardView } from './PromoCardView';
import type { PromoCard } from './promoCards';

// Promo cards (Fresh under its header, Meat after Prawns & Crab) in the shared sliding row.
export function PromoCarousel({ cards, onOrder }: { cards: PromoCard[]; onOrder: (card: PromoCard) => void }) {
  const minutes = useDeliveryEstimateMinutes();
  if (!cards.length) return null;
  return <View testID="promo-carousel" style={{ paddingTop: 8, paddingBottom: 8 }}>
    <LoopCarousel items={cards} renderCard={(card, size) => <PromoCardView card={card} {...size} minutes={minutes} onOrder={onOrder} />} />
  </View>;
}
