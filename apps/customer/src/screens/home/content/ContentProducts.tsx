import { DESIGN_CARD_FRAME, DESIGN_CARD_GAP, designCardWidth, PRODUCT_BAND_TEXT_INSET, SLIDE_CARD_FRAME, ProductCardSurfaceContext } from '../products/ProductCardLayout';
import { ProductTitleLayout } from '../products/ProductTitleLayout';
import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { useCallback, useContext } from 'react';
import { BandRailContext } from './design-band/bandRail';
import { View, useWindowDimensions } from 'react-native';
import { horizontalProductCardWidth } from '../products/horizontalProductLayout';
import { HorizontalProductRail } from '../products/HorizontalProductRail';
import type { Product } from '../products/types';
import { GroceryProductTile } from '../groceries/components/GroceryProductTile';
import type { HomeContentSection } from './contracts';

export function ContentProducts({
  products,
  section,
  design = false,
}: {
  products: Product[];
  section: HomeContentSection;
  /** Inside a tinted design card (DesignShelfCard). */
  design?: boolean;
}) {
  const { width } = useWindowDimensions();
  const rail = useContext(BandRailContext);
  const cardWidth = rail?.cardWidth ?? horizontalProductCardWidth(width);
  // Bands have a joined image/details surface with inset text and full-width photos.
  // Plain sections use the same card as Grocery; only bands get the white
  // joined card that sits on their colour.
  const band = section.style === 'band';
  const managed = band;
  const shellWidth = cardWidth;
  const productCard = useCallback((product: Product) => (
    <>
      {/* In a sliding band every card fills the row, so all are one height. */}
      <View style={managed ? [{ backgroundColor: '#FFFFFF', borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden' }, rail ? { flexGrow: 1 } : null] : undefined}>
        <ProductCardSurfaceContext.Provider value={rail ? 'slide' : band ? 'band' : 'standard'}>
          <GroceryProductTile product={product} showImage={section.showProductImages !== false} />
        </ProductCardSurfaceContext.Provider>
      </View>
      {section.id === 'something-new' && product.description && (
        <Text numberOfLines={3} className="mt-2 text-[11px] leading-4 text-ink/60">
          {product.description}
        </Text>
      )}
    </>
  ), [section.showProductImages, section.id, band, managed, rail]);
  const designCard = useCallback((product: Product) => (
    <ProductCardSurfaceContext.Provider value="design">
      <GroceryProductTile product={product} showImage={section.showProductImages !== false} />
    </ProductCardSurfaceContext.Provider>
  ), [section.showProductImages]);
  if (design) {
    if (section.layout === 'grid') {
      // Four across is too narrow for the stepper inside a card.
      const columns = Math.min(3, section.columns);
      return <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: DESIGN_CARD_GAP, rowGap: DESIGN_CARD_GAP }}>
        {products.map((product) => (
          <View key={product.id} style={{ width: `${100 / columns}%`, paddingHorizontal: DESIGN_CARD_GAP / 2 }}>{designCard(product)}</View>
        ))}
      </View>;
    }
    const designWidth = designCardWidth(width);
    return <HorizontalProductRail design products={products} cardWidth={designWidth} contentWidth={designWidth} titleWidth={designWidth - DESIGN_CARD_FRAME * 2} renderProduct={designCard} />;
  }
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
  return <ProductCardSurfaceContext.Provider value={rail ? 'slide' : band ? 'band' : 'standard'}><HorizontalProductRail products={products} cardWidth={shellWidth} contentWidth={rail ? shellWidth - SLIDE_CARD_FRAME * 2 : managed ? shellWidth - 2 : cardWidth} titleWidth={managed ? shellWidth - 2 - PRODUCT_BAND_TEXT_INSET * 2 : cardWidth} renderProduct={productCard} /></ProductCardSurfaceContext.Provider>;
}
