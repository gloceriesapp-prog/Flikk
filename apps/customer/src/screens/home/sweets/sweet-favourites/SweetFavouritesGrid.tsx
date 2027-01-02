import { useSweetsShelfProducts } from '../catalogue/SweetsCatalogue';
import { SweetsMainProductGrid } from '../components/SweetsMainProductGrid';

export function SweetFavouritesGrid({ imageUrl }: { imageUrl?: string } = {}) {
 const catalogueProducts = useSweetsShelfProducts('picks', 6);
  return (
    <SweetsMainProductGrid
      products={catalogueProducts}
      imageUrl={imageUrl}
      testID="sweet-favourites-grid"
      cardPrefix="sweet-favourite"
    />
  );
}
