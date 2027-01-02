import { SweetsShelfButton } from '../catalogue/SweetsShelfButton';
import { useSweetsShelfProducts } from '../catalogue/SweetsCatalogue';
import { SweetsProductShelf } from '../components/SweetsProductShelf';
import { View } from 'react-native';
import { useLanguageRender } from '../../../../features/language/translate';
import { SectionTitle } from '../../components/SectionTitle';
import { LADDU_HEADING_IMAGE } from './data';

export function LadduFavouritesSection() {
 const catalogueProducts = useSweetsShelfProducts('laddu', 6);
  useLanguageRender();
  return (
    <View testID="sweets-laddu-favourites" className="bg-white pb-8 pt-2">
      <SectionTitle
        subtitle="Little rounds of happiness"
        imageUrl={LADDU_HEADING_IMAGE}
      >
        Laddu Favourites
      </SectionTitle>
      <SweetsProductShelf products={catalogueProducts} />
      <SweetsShelfButton shelf="laddu" title="Laddu Favourites" previewCount={6} />
    </View>
  );
}
