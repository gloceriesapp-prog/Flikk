import { SweetsShelfButton } from '../catalogue/SweetsShelfButton';
import { View } from 'react-native';
import { useLanguageRender } from '../../../../features/language/translate';
import { SectionTitle } from '../../components/SectionTitle';
import { SWEET_FAVOURITES_HEADING_IMAGE } from './data';
import { SweetFavouritesGrid } from './SweetFavouritesGrid';

export function SweetFavouritesSection({ imageUrl }: { imageUrl?: string } = {}) {
  useLanguageRender();
  return (
    <View testID="sweet-favourites-section" className="bg-white pb-8 pt-2">
      <SectionTitle
        subtitle="Little treats for every celebration"
        imageUrl={SWEET_FAVOURITES_HEADING_IMAGE}
      >
        Sweet Favourites
      </SectionTitle>
      <SweetFavouritesGrid imageUrl={imageUrl} />
      <SweetsShelfButton shelf="picks" title="Sweet Favourites" previewCount={6} />
    </View>
  );
}
