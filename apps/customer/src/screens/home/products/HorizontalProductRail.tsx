import { memo, useCallback, type ReactElement } from 'react';
import { FlatList, View } from 'react-native';
import { HORIZONTAL_PRODUCT_CARD_GAP } from './horizontalProductLayout';
import { ProductTitleLayout } from './ProductTitleLayout';
import { ProductCardWidthContext } from './ProductCardLayout';
import { useImageLookahead } from '../../../components/media/useImageLookahead';
import { ImageRequestPriorityBoundary } from '../../../components/media/ImageRequestPriority';
import type { Product } from './types';

const coverImage = (product: Product) => [product.imageUrls?.[0] ?? product.imageUrl];
const keyForProduct = (product: Product) => product.id;
const separator = () => <View style={{ width: HORIZONTAL_PRODUCT_CARD_GAP }} />;

// Keep large rails bounded independently of the vertical section list. A
// horizontal virtualizer can safely live inside the vertical Home virtualizer.
export const HorizontalProductRail = memo(function HorizontalProductRail({ products, cardWidth, contentWidth = cardWidth, titleWidth = contentWidth, renderProduct }: {
  products: Product[];
  cardWidth: number;
  /** Optional inner width when a shelf adds padding around each product. */
  contentWidth?: number;
  titleWidth?: number;
  renderProduct: (product: Product) => ReactElement;
}) {
  const { visibleIndices, onViewableItemsChanged, viewabilityConfig, parentPriority } = useImageLookahead(products, coverImage, 4, 6);
  const renderItem = useCallback(({ item, index }: { item: Product; index: number }) => (
    <View style={{ width: cardWidth }}><ProductCardWidthContext.Provider value={contentWidth}><ImageRequestPriorityBoundary priority={parentPriority === 'low' || !visibleIndices.has(index) ? 'low' : 'high'}>{renderProduct(item)}</ImageRequestPriorityBoundary></ProductCardWidthContext.Provider></View>
  ), [cardWidth, contentWidth, renderProduct, parentPriority, visibleIndices]);
  const getItemLayout = useCallback((_: unknown, index: number) => ({
    length: cardWidth, offset: (cardWidth + HORIZONTAL_PRODUCT_CARD_GAP) * index, index,
  }), [cardWidth]);
  return <ProductTitleLayout products={products} cardWidth={titleWidth}><FlatList testID="horizontal-product-rail" horizontal data={products} keyExtractor={keyForProduct} renderItem={renderItem}
    onViewableItemsChanged={onViewableItemsChanged} viewabilityConfig={viewabilityConfig}
    ItemSeparatorComponent={separator} getItemLayout={getItemLayout}
    initialNumToRender={4} maxToRenderPerBatch={1} windowSize={3} updateCellsBatchingPeriod={50}
    removeClippedSubviews={false} showsHorizontalScrollIndicator={false}
    contentContainerStyle={{ alignItems: 'flex-start', paddingHorizontal: 16 }}
    snapToInterval={cardWidth + HORIZONTAL_PRODUCT_CARD_GAP} snapToAlignment="start" decelerationRate="fast" /></ProductTitleLayout>;
});
