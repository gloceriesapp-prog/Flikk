import { useContext } from 'react';
import { View } from 'react-native';
import { HomeProductCollectionButton } from '../../components/HomeSectionButton';
import { SweetsCatalogueContext } from './SweetsCatalogue';
import { selectSweetsShelf, type SweetsShelf } from './shelves';

export function SweetsShelfButton({ shelf, title, previewCount }: { shelf: SweetsShelf; title: string; previewCount: number }) {
  const catalogue = useContext(SweetsCatalogueContext);
  const products = selectSweetsShelf(catalogue, shelf, Infinity);
  if (products.length <= previewCount) return null;
  return <View className="px-4"><HomeProductCollectionButton label="See all" title={title}
    products={products} preview={products.slice(0, previewCount)} /></View>;
}
