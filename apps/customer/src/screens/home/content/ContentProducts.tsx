import { PRODUCT_BAND_TEXT_INSET, ProductCardSurfaceContext } from '../products/ProductCardLayout';
import { ProductTitleLayout } from '../products/ProductTitleLayout';
import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { useCallback } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { horizontalProductCardWidth } from '../products/horizontalProductLayout';
import { HorizontalProductRail } from '../products/HorizontalProductRail';
import type { Product } from '../products/types';
import { GroceryProductTile } from '../groceries/components/GroceryProductTile';
import type { HomeContentSection } from './contracts';

export function ContentProducts({
  products,
  section,
}: {
  products: Product[];
  section: HomeContentSection;
}) {
  const { width } = useWindowDimensions();
  const cardWidth = horizontalProductCardWidth(width);
  // Bands have a joined image/details surface with inset text and full-width photos.
  // Plain sections use the same card as Grocery; only bands get the white
  // joined card that sits on their colour.
  const band = section.style === 'band';
  const managed = band;
  const shellWidth = cardWidth;
  const productCard = useCallback((product: Product) => (
    <>
      <View style={managed ? { backgroundColor: '#FFFFFF', borderRadius: 16, borderCurve: 'continuous', borderWidth: 1, borderColor: '#E1E3E6' } : undefined}>
        <View style={managed ? { borderRadius: 15, borderCurve: 'continuous', overflow: 'hidden' } : undefined}>
        <ProductCardSurfaceContext.Provider value={band ? 'band' : 'standard'}>
          <GroceryProductTile product={product} showImage={section.showProductImages !== false} />
        </ProductCardSurfaceContext.Provider>
        </View>
      </View>
      {section.id === 'something-new' && product.description && (
        <Text numberOfLines={3} className="mt-2 text-[11px] leading-4 text-ink/60">
          {product.description}
        </Text>
      )}
    </>
  ), [section.showProductImages, section.id, band, managed]);
  if (section.layout === 'grid')
    return (
      <ProductCardSurfaceContext.Provider value={band ? 'band' : 'standard'}><ProductTitleLayout products={products}><View className="px-4">
        <View className="-mx-[6px] flex-row flex-wrap items-start gap-y-5">
          {products.map((product) => (
            <View key={product.id} className="px-[6px]" style={{ width: `${100 / section.columns}%` }}>
              {productCard(product)}
            </View>
          ))}
        </View>
      </View></ProductTitleLayout></ProductCardSurfaceContext.Provider>
    );
  return <ProductCardSurfaceContext.Provider value={band ? 'band' : 'standard'}><HorizontalProductRail products={products} cardWidth={shellWidth} contentWidth={managed ? shellWidth - 2 : cardWidth} titleWidth={managed ? shellWidth - 2 - PRODUCT_BAND_TEXT_INSET * 2 : cardWidth} renderProduct={productCard} /></ProductCardSurfaceContext.Provider>;
}
