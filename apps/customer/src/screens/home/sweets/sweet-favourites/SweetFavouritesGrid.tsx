import { useSweetsShelf } from '../catalogue/SweetsCatalogue';
import { SweetsMainProductGrid } from '../components/SweetsMainProductGrid';
import { SWEET_FAVOURITES } from './data';

export function SweetFavouritesGrid({ imageUrl }: { imageUrl?: string } = {}) {
 const catalogueProducts = useSweetsShelf('picks', SWEET_FAVOURITES, 6);
  return (
    <SweetsMainProductGrid
      products={catalogueProducts}
      imageUrl={imageUrl}
      testID="sweet-favourites-grid"
      cardPrefix="sweet-favourite"
    />
  );
}
