import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { GroceryCollectionScreen } from '../components/GroceryCollectionScreen';
import { KITCHEN_GROUPS } from './data';
import { KITCHEN_PREVIEW_PRODUCTS } from './previewProducts';

export function KitchenEssentialsScreen() {
  useLanguageRender();
  return <GroceryCollectionScreen title={translateUI("ui.2fff7d7bab248026", undefined, "Kitchen Essentials")} groups={KITCHEN_GROUPS} previewProducts={KITCHEN_PREVIEW_PRODUCTS} />;
}
