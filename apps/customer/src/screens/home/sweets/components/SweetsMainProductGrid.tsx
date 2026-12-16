import { ProductTitleLayout } from '../../products/ProductTitleLayout';
import { useContext } from 'react';
import { SweetsCatalogueContext } from '../catalogue/SweetsCatalogue';
import { ProductCard } from '../../products/ProductCard';
import { View, useWindowDimensions } from 'react-native';
import { ProductCardWidthContext } from '../../products/ProductCardLayout';
import type { SweetFavouritePreview } from '../sweet-favourites/data';

// Shares the standard card controller, stock guards and cart behavior.
export function SweetsMainProductGrid({
  products,
  imageUrl,
  testID,
  cardPrefix,
}: {
  products: readonly SweetFavouritePreview[];
  imageUrl?: string;
  testID: string;
  cardPrefix: string;
}) {
  const { width } = useWindowDimensions();
  const cardWidth = Math.floor((width - 16 - 16) / 3);
  const catalogue = useContext(SweetsCatalogueContext);
  const ids = new Set(products.map(product => product.id));
  const samples = catalogue.filter(product => ids.has(product.id));
  return (
    <ProductTitleLayout products={samples} cardWidth={cardWidth}><ProductCardWidthContext.Provider value={cardWidth}>
      <View
        testID={testID}
        style={{
          paddingHorizontal: 8,
          flexDirection: 'row',
          flexWrap: 'wrap',
          columnGap: 8,
          rowGap: 20,
        }}
      >
        {samples.map((product) => (
          <View
            key={product.id}
            testID={`${cardPrefix}-${product.id}`}
            style={{ width: cardWidth }}
          >
            <ProductCard product={product} widthClassName="w-full" />
          </View>
        ))}
      </View>
    </ProductCardWidthContext.Provider></ProductTitleLayout>
  );
}
