import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { GroceryCollectionScreen } from '../../groceries/components/GroceryCollectionScreen';
import { VEGETABLE_GROUPS, VEGETABLE_PREVIEW_PRODUCTS } from './data';

export function EverydayVegetablesScreen() {
  useLanguageRender();
  return <GroceryCollectionScreen title={translateUI("ui.59e7c86aca47ac9c", undefined, "Everyday Vegetables")} groups={VEGETABLE_GROUPS} previewProducts={VEGETABLE_PREVIEW_PRODUCTS} />;
}
