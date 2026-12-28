import { ProductTitleLayout } from './ProductTitleLayout';
import { ProductCardWidthContext } from './ProductCardLayout';
import { useCallback } from 'react';
import { withOnionBadgePreview } from './merchandisingBadge';
import { View, useWindowDimensions } from 'react-native';
import { HorizontalProductRail } from './HorizontalProductRail';
import { ProductCard } from './ProductCard';
import { horizontalProductCardWidth } from './horizontalProductLayout';
import { SectionTitle } from '../components/SectionTitle';
import { useCategoryWindows, useDeliveryEstimateMinutes } from '../../../api/deliverySettings';
import { productAvailability } from '../../../utils/productAvailability';
import type { HomeProductLayout } from '../../../../../../packages/home-content/sectionLayout.js';
import type { Product } from './types';

interface Props {
  title?: string;
  subtitle?: string | null;
  products: Product[];
  layout?: HomeProductLayout;
  showDiscountBadge?: boolean;
  /** Shrinks the horizontal row's cards. */
  cardScale?: number;
}

export function ProductSection({ title, subtitle, products, layout = 'grid', showDiscountBadge = false, cardScale = 1 }: Props) {
  products = withOnionBadgePreview(products, title);
  const { width } = useWindowDimensions();
  const cardWidth = Math.round(horizontalProductCardWidth(width) * cardScale);
  const gridCardWidth = Math.max(80, (width - 24 - 10) / 3);
  const estimatedMinutes = useDeliveryEstimateMinutes();
  const categoryWindows = useCategoryWindows();
  const renderProduct = useCallback((product: Product) => {
    const availability = productAvailability(product);
    return (
      <ProductCard
        product={product}
        showDiscountBadge={showDiscountBadge}
        widthClassName="w-full"
        estimatedMinutes={estimatedMinutes}
        categoryWindows={categoryWindows}
        isAvailable={availability.isAvailable}
        availabilityLabel={availability.label}
      />
    );
  }, [estimatedMinutes, categoryWindows, showDiscountBadge]);
  if (!products.length) return null;
  const horizontal = layout === 'horizontal';

  return (
    <ProductTitleLayout products={products}><View className={title ? 'mb-4 pt-6' : undefined}>
      {title && <SectionTitle subtitle={subtitle}>{title}</SectionTitle>}
      {horizontal ? (
        <HorizontalProductRail products={products} cardWidth={cardWidth} renderProduct={renderProduct} />
      ) : (
        <View className="px-3">
          <ProductCardWidthContext.Provider value={gridCardWidth}>
            <View className="-mx-[5px] flex-row flex-wrap items-start gap-y-5">{products.map(product => <View key={product.id} className="px-[5px]" style={{ width: '33.333333%' }}>{renderProduct(product)}</View>)}</View>
          </ProductCardWidthContext.Provider>
        </View>
      )}
    </View></ProductTitleLayout>
  );
}
