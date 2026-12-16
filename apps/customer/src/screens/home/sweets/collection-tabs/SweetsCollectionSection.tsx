import { SweetsShelfButton } from '../catalogue/SweetsShelfButton';
import { useSweetsShelf } from '../catalogue/SweetsCatalogue';
import { useState } from 'react';
import { View } from 'react-native';
import { SweetsPreviewProducts } from '../components/SweetsPreviewProducts';
import { sweetsPalette } from '../sweetsPalette';
import { SweetsCollectionTabs } from './SweetsCollectionTabs';
import { COLLECTION_PREVIEW_PRODUCTS } from './previewCards';
import type { SweetsCollection } from './data';

export function SweetsCollectionSection({ value, onChange }: { value?: SweetsCollection; onChange?: (value: SweetsCollection) => void } = {}) {
  const [localCollection, setLocalCollection] = useState<SweetsCollection>('picks');
  const collection = value ?? localCollection;
  const setCollection = onChange ?? setLocalCollection;
  const catalogueProducts = useSweetsShelf(collection === 'picks' ? 'picks' : collection === 'kaju' ? 'kaju' : collection === 'bengali' ? 'bengali' : 'namkeen', COLLECTION_PREVIEW_PRODUCTS[collection], 6);
  return (
    <View testID="sweets-collection-section" style={{ backgroundColor: sweetsPalette.background }}>
      <SweetsCollectionTabs value={collection} onChange={setCollection} />
      <View style={{ paddingTop: 16, paddingBottom: 18 }}>
        <SweetsPreviewProducts
          products={catalogueProducts}
          horizontal
          collectionStyle
          testID="sweets-collection-product-rail"
          cardPrefix="sweets-collection-product"
        />
        
      </View>
      <SweetsShelfButton shelf={collection === 'picks' ? 'picks' : collection === 'kaju' ? 'kaju' : collection === 'bengali' ? 'bengali' : 'namkeen'} title="Sweets" previewCount={6} />
    </View>
  );
}
