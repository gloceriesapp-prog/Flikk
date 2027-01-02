import { SweetsShelfButton } from '../catalogue/SweetsShelfButton';
import { useSweetsShelfProducts } from '../catalogue/SweetsCatalogue';
import { SweetsProductShelf } from '../components/SweetsProductShelf';
import { useState } from 'react';
import { View } from 'react-native';
import { sweetsPalette } from '../sweetsPalette';
import { SweetsCollectionTabs } from './SweetsCollectionTabs';
import type { SweetsCollection } from './data';

export function SweetsCollectionSection({ value, onChange }: { value?: SweetsCollection; onChange?: (value: SweetsCollection) => void } = {}) {
  const [localCollection, setLocalCollection] = useState<SweetsCollection>('picks');
  const collection = value ?? localCollection;
  const setCollection = onChange ?? setLocalCollection;
  // The four tabs share their names with the shelves.
  const catalogueProducts = useSweetsShelfProducts(collection, 6);
  return (
    <View testID="sweets-collection-section" style={{ backgroundColor: sweetsPalette.background }}>
      <SweetsCollectionTabs value={collection} onChange={setCollection} />
      <View style={{ paddingTop: 16, paddingBottom: 18 }}>
        <SweetsProductShelf products={catalogueProducts} coloured />
      </View>
      <SweetsShelfButton shelf={collection} title="Sweets" previewCount={6} />
    </View>
  );
}
