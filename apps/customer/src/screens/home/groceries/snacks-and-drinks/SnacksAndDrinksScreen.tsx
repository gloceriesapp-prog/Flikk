import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { GroceryCollectionScreen } from '../components/GroceryCollectionScreen';
import { SNACKS_GROUPS } from './data';
import { SNACKS_PREVIEW_PRODUCTS } from './previewProducts';

export function SnacksAndDrinksScreen() {
  useLanguageRender();
  return <GroceryCollectionScreen title={translateUI("ui.c2e55c5409f31b5e", undefined, "Snacks & Drinks")} groups={SNACKS_GROUPS} previewProducts={SNACKS_PREVIEW_PRODUCTS} />;
}
