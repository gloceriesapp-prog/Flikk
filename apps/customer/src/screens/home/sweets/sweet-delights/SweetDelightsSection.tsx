import { SweetsShelfButton } from '../catalogue/SweetsShelfButton';
import { useSweetsShelf } from '../catalogue/SweetsCatalogue';
import { View } from 'react-native';
import { useLanguageRender } from '../../../../features/language/translate';
import { SectionTitle } from '../../components/SectionTitle';
import { SweetsMainProductGrid } from '../components/SweetsMainProductGrid';
import { SWEET_FAVOURITES, SWEET_FAVOURITES_HEADING_IMAGE } from '../sweet-favourites/data';

export function SweetDelightsSection({ imageUrl }: { imageUrl?: string } = {}) {
 const catalogueProducts = useSweetsShelf('picks', SWEET_FAVOURITES, 6);
  useLanguageRender();
  return (
    <View
      testID="sweets-delights-section"
      style={{ backgroundColor: '#FFFFFF', paddingTop: 24, paddingBottom: 28 }}
    >
      <SectionTitle
        subtitle="A little treat for every mood"
        imageUrl={SWEET_FAVOURITES_HEADING_IMAGE}
      >
        Sweet Delights
      </SectionTitle>
      <SweetsMainProductGrid
        products={catalogueProducts}
        imageUrl={imageUrl}
        testID="sweets-delights-grid"
        cardPrefix="sweets-delight-card"
      />
      
      <SweetsShelfButton shelf="picks" title="Sweet Delights" previewCount={6} />
    </View>
  );
}
