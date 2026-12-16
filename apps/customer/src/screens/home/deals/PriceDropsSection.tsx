import { ProductTitleLayout } from '../products/ProductTitleLayout';
import { HORIZONTAL_PRODUCT_CARD_GAP, horizontalProductCardWidth } from '../products/horizontalProductLayout';
// "Biggest Price Drops" — the price-drop row (highest
// % / ₹ off, first 4 of the nearest-store discounted feed). Renamed from the
// old "Deals for You" section: this one is specifically the price-drop
// showcase; the plain ProductCard "Deals for You" row lives in
// DealsForYouSection.tsx now.
import { ScrollView, View , useWindowDimensions } from 'react-native';
import { ProductCard } from '../products/ProductCard';
import { ProductCardWidthContext } from '../products/ProductCardLayout';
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
    <ProductTitleLayout products={offers}><View className="mb-4 bg-white pt-6">
      <SectionTitle subtitle={subtitle}>{title}</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: HORIZONTAL_PRODUCT_CARD_GAP }}
        snapToInterval={cardWidth + HORIZONTAL_PRODUCT_CARD_GAP} snapToAlignment="start" decelerationRate="fast">
        {offers.map((product) => (
          // Same tile card as every other row.
          <View key={product.id} style={{ width: cardWidth }}>
            <ProductCardWidthContext.Provider value={cardWidth}><ProductCard product={product} widthClassName="w-full" /></ProductCardWidthContext.Provider>
          </View>
        ))}
      </ScrollView>
    </View></ProductTitleLayout>
  );
}
