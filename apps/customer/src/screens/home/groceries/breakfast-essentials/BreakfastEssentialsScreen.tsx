import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { GroceryCollectionScreen } from '../components/GroceryCollectionScreen';
import { BREAKFAST_GROUPS } from './data';

export function BreakfastEssentialsScreen() {
  useLanguageRender();
  return <GroceryCollectionScreen title={translateUI("ui.66ed4666bf967c07", undefined, "Breakfast Essentials")} groups={BREAKFAST_GROUPS} />;
}
