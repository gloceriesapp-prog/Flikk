import { useCallback } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { ProductCard } from '../../products/ProductCard';
import { HorizontalProductRail } from '../../products/HorizontalProductRail';
import { horizontalProductCardWidth } from '../../products/horizontalProductLayout';
import { PRODUCT_BAND_TEXT_INSET, ProductCardSurfaceContext } from '../../products/ProductCardLayout';
import type { Product } from '../../products/types';

// A Sweets shelf drawn with the app's main product card, so + / stepper, pack
// choices and stock behave as everywhere else. On a coloured shelf the card
// takes its white backing, the same as coloured shelves on other tabs.
export function SweetsProductShelf({ products, coloured = false }: { products: Product[]; coloured?: boolean }) {
  const { width } = useWindowDimensions();
  const cardWidth = horizontalProductCardWidth(width);
  const renderProduct = useCallback((product: Product) => coloured ? (
    <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden' }}>
      <ProductCardSurfaceContext.Provider value="band">
        <ProductCard product={product} widthClassName="w-full" />
      </ProductCardSurfaceContext.Provider>
    </View>
  ) : <ProductCard product={product} widthClassName="w-full" />, [coloured]);
  return <HorizontalProductRail products={products} cardWidth={cardWidth}
    contentWidth={coloured ? cardWidth - 2 : cardWidth}
    titleWidth={coloured ? cardWidth - 2 - PRODUCT_BAND_TEXT_INSET * 2 : cardWidth}
    renderProduct={renderProduct} />;
}
