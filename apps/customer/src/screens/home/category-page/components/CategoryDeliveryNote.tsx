import { LocalizedText as Text } from "../../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { View } from 'react-native';
import { useCategoryWindows, useDeliveryEstimateMinutes } from '../../../../api/deliverySettings';
import { deliveryWindowFor, formatWindow } from '../../../../utils/deliveryWindow';

// Top of a category page whose products take longer (Settings → Delivery
// time by category): "Delivery 45–60 mins · cut fresh", so the longer time
// is clear before anything goes in the cart. Nothing when it's the normal time.
export function CategoryDeliveryNote({ categories }: { categories: string[] }) {
  useLanguageRender();
  const base = useDeliveryEstimateMinutes();
  const window = deliveryWindowFor(categories, base, useCategoryWindows());
  if (!window.category && !categories.some(category => category.trim().toLowerCase() === 'meat')) return null;
  return (
    <View className="mx-4 mb-3 flex-row items-center self-start rounded-full bg-[#FEF3C7] px-3 py-1.5" testID="category-delivery-note">
      <Text className="text-[12px] font-semibold text-[#92400E]">Meat delivery in {formatWindow(window)}{window.note ? translateUI("ui.f6b53f9c8ab3ef67", {value1: window.note}, " · {value1}") : ''}</Text>
    </View>
  );
}

// The logical Meat rule covers raw meat filed under Non Veg without
// assigning the same longer estimate to fish or seafood products.
export const MEAT_CATEGORIES = ['Meat'];
