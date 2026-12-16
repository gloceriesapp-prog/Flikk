import { SweetsShelfButton } from '../catalogue/SweetsShelfButton';
import { useSweetsShelf } from '../catalogue/SweetsCatalogue';
import { View } from 'react-native';
import { useLanguageRender } from '../../../../features/language/translate';
import { SectionTitle } from '../../components/SectionTitle';
import { SweetsPreviewProducts } from '../components/SweetsPreviewProducts';
import { LADDU_HEADING_IMAGE, LADDU_PREVIEW_PRODUCTS } from './data';

export function LadduFavouritesSection() {
 const catalogueProducts = useSweetsShelf('laddu', LADDU_PREVIEW_PRODUCTS, 6);
  useLanguageRender();
  return (
    <View testID="sweets-laddu-favourites" className="bg-white pb-8 pt-2">
      <SectionTitle
        subtitle="Little rounds of happiness"
        imageUrl={LADDU_HEADING_IMAGE}
      >
        Laddu Favourites
      </SectionTitle>
      <SweetsPreviewProducts
        products={catalogueProducts}
        horizontal
        testID="laddu-product-rail"
        cardPrefix="laddu-card"
      />
      <SweetsShelfButton shelf="laddu" title="Laddu Favourites" previewCount={6} />
    </View>
  );
}
