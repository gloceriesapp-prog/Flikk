import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { GroceryCollectionScreen } from '../../groceries/components/GroceryCollectionScreen';
import { FRUIT_GROUPS, FRUIT_PREVIEW_PRODUCTS } from './data';

export function FruitFavouritesScreen() {
  useLanguageRender();
  return <GroceryCollectionScreen title={translateUI("ui.0d84bca76a067264", undefined, "Fruit Favourites")} groups={FRUIT_GROUPS} previewProducts={FRUIT_PREVIEW_PRODUCTS} />;
}
