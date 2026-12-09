import { HORIZONTAL_PRODUCT_CARD_GAP, horizontalProductCardWidth } from '../products/horizontalProductLayout';
// "Biggest Price Drops" — the DealCard row (highest
// % / ₹ off, first 4 of the nearest-store discounted feed). Renamed from the
// old "Deals for You" section: this one is specifically the price-drop
// showcase; the plain ProductCard "Deals for You" row lives in
// DealsForYouSection.tsx now.
import { ScrollView, View , useWindowDimensions } from 'react-native';
import { DealCard } from './DealCard';
import { SectionTitle } from '../components/SectionTitle';
import type { Product } from '../products/types';

const MAX_OFFERS = 4;

interface Props { products: Product[]; title: string; subtitle?: string | null; }

export function PriceDropsSection({ products, title, subtitle }: Props) {
  const { width: viewportWidth } = useWindowDimensions();
  const cardWidth = horizontalProductCardWidth(viewportWidth);
  const offers = products.slice(0, MAX_OFFERS);
  if (offers.length === 0) return null;
  return (
    <View className="mb-10 bg-white pt-10">
      <SectionTitle subtitle={subtitle}>{title}</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: HORIZONTAL_PRODUCT_CARD_GAP }}
        snapToInterval={cardWidth + HORIZONTAL_PRODUCT_CARD_GAP} snapToAlignment="start" decelerationRate="fast">
        {offers.map((product) => (
          <DealCard key={product.id} product={product} />
        ))}
      </ScrollView>
    </View>
  );
}
