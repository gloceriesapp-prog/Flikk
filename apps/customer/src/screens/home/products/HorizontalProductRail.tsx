import { memo, useCallback, type ReactElement } from 'react';
import { FlatList, View } from 'react-native';
import { HORIZONTAL_PRODUCT_CARD_GAP } from './horizontalProductLayout';
import { ProductCardWidthContext } from './ProductCardLayout';
import type { Product } from './types';

const keyForProduct = (product: Product) => product.id;
const separator = () => <View style={{ width: HORIZONTAL_PRODUCT_CARD_GAP }} />;

// Keep large rails bounded independently of the vertical section list. A
// horizontal virtualizer can safely live inside the vertical Home virtualizer.
export const HorizontalProductRail = memo(function HorizontalProductRail({ products, cardWidth, renderProduct }: {
  products: Product[];
  cardWidth: number;
  renderProduct: (product: Product) => ReactElement;
}) {
  const renderItem = useCallback(({ item }: { item: Product }) => (
    <View style={{ width: cardWidth }}><ProductCardWidthContext.Provider value={cardWidth}>{renderProduct(item)}</ProductCardWidthContext.Provider></View>
  ), [cardWidth, renderProduct]);
  const getItemLayout = useCallback((_: unknown, index: number) => ({
    length: cardWidth, offset: (cardWidth + HORIZONTAL_PRODUCT_CARD_GAP) * index, index,
  }), [cardWidth]);
  return <FlatList testID="horizontal-product-rail" horizontal data={products} keyExtractor={keyForProduct} renderItem={renderItem}
    ItemSeparatorComponent={separator} getItemLayout={getItemLayout}
    initialNumToRender={4} maxToRenderPerBatch={1} windowSize={3} updateCellsBatchingPeriod={50}
    removeClippedSubviews={false} showsHorizontalScrollIndicator={false}
    contentContainerStyle={{ alignItems: 'flex-start', paddingHorizontal: 16 }}
    snapToInterval={cardWidth + HORIZONTAL_PRODUCT_CARD_GAP} snapToAlignment="start" decelerationRate="fast" />;
});
