import { memo, useCallback, useContext, type ReactElement } from 'react';
import { Animated, FlatList, View } from 'react-native';
import { BAND_CARD_GAP, BandRailContext } from '../content/design-band/bandRail';
import { HORIZONTAL_PRODUCT_CARD_GAP } from './horizontalProductLayout';
import { ProductTitleLayout } from './ProductTitleLayout';
import { DESIGN_CARD_GAP, DESIGN_CARD_LEAD, ProductCardWidthContext } from './ProductCardLayout';
import { useImageLookahead } from '../../../components/media/useImageLookahead';
import { ImageRequestPriorityBoundary } from '../../../components/media/ImageRequestPriority';
import type { Product } from './types';

const coverImage = (product: Product) => [product.imageUrls?.[0] ?? product.imageUrl];
const keyForProduct = (product: Product) => product.id;
const separator = () => <View style={{ width: HORIZONTAL_PRODUCT_CARD_GAP }} />;
const tightSeparator = () => <View style={{ width: DESIGN_CARD_GAP }} />;
const bandSeparator = () => <View style={{ width: BAND_CARD_GAP }} />;

// Keep large rails bounded independently of the vertical section list. A
// horizontal virtualizer can safely live inside the vertical Home virtualizer.
export const HorizontalProductRail = memo(function HorizontalProductRail({ products, cardWidth, contentWidth = cardWidth, titleWidth = contentWidth, renderProduct, design = false }: {
  products: Product[];
  cardWidth: number;
  /** Optional inner width when a shelf adds padding around each product. */
  contentWidth?: number;
  titleWidth?: number;
  renderProduct: (product: Product) => ReactElement;
  /** Closer spacing inside a design card. */
  design?: boolean;
}) {
  const { visibleIndices, onViewableItemsChanged, viewabilityConfig, parentPriority } = useImageLookahead(products, coverImage, 4, 6);
  const renderItem = useCallback(({ item, index }: { item: Product; index: number }) => (
    <View style={{ width: cardWidth }}><ProductCardWidthContext.Provider value={contentWidth}><ImageRequestPriorityBoundary priority={parentPriority === 'low' || !visibleIndices.has(index) ? 'low' : 'high'}>{renderProduct(item)}</ImageRequestPriorityBoundary></ProductCardWidthContext.Provider></View>
  ), [cardWidth, contentWidth, renderProduct, parentPriority, visibleIndices]);
  const band = useContext(BandRailContext);
  const lead = design ? DESIGN_CARD_LEAD : band?.lead ?? 16;
  const gap = design ? DESIGN_CARD_GAP : band ? BAND_CARD_GAP : HORIZONTAL_PRODUCT_CARD_GAP;
  const getItemLayout = useCallback((_: unknown, index: number) => ({
    length: cardWidth, offset: lead + (cardWidth + gap) * index, index,
  }), [cardWidth, lead, gap]);
  const List = band ? Animated.FlatList<Product> : FlatList<Product>;
  return <ProductTitleLayout products={products} cardWidth={titleWidth}><List testID="horizontal-product-rail" horizontal data={products} keyExtractor={keyForProduct} renderItem={renderItem}
    onViewableItemsChanged={onViewableItemsChanged} viewabilityConfig={viewabilityConfig}
    ItemSeparatorComponent={design ? tightSeparator : band ? bandSeparator : separator} getItemLayout={getItemLayout}
    initialNumToRender={3} maxToRenderPerBatch={1} windowSize={2} updateCellsBatchingPeriod={40}
    removeClippedSubviews={false} showsHorizontalScrollIndicator={false}
    contentContainerStyle={{ alignItems: band ? 'stretch' : 'flex-start', paddingLeft: lead, paddingRight: design ? DESIGN_CARD_LEAD : 16 }}
    // A band scrolls freely so the cards glide over its artwork; other rails snap.
    onScroll={band?.onScroll} scrollEventThrottle={16}
    snapToInterval={band ? undefined : cardWidth + gap} snapToAlignment="start" decelerationRate={band ? 'normal' : 'fast'} /></ProductTitleLayout>;
});
