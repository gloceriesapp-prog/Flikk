import { View } from 'react-native';
import { LocalizedText as Text } from '../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../features/language/translate';

// Fish delivery type on a product: tells the customer before adding that a
// pre-order fish arrives at a time they pick in the cart (not in minutes),
// and that a "now or later" fish can be scheduled there too.
export function slotDeliveryLabel(kind: 'optional' | 'required'): string {
  return kind === 'required'
    ? translateUI('ui.slot_delivery_required', undefined, 'Pre-order · pick a time')
    : translateUI('ui.slot_delivery_optional', undefined, 'Now or schedule');
}

export function SlotDeliveryTag({ kind, onDark = false }: { kind: 'optional' | 'required'; onDark?: boolean }) {
  useLanguageRender();
  return (
    <View className={`self-start rounded-md px-1.5 py-0.5 ${onDark ? 'bg-white/15' : kind === 'required' ? 'bg-[#F1EAF4]' : 'bg-[#EEF3FF]'}`}>
      <Text numberOfLines={1} className={`text-[10px] font-semibold ${onDark ? 'text-white' : kind === 'required' ? 'text-[#4A2C5A]' : 'text-[#2457F5]'}`}>
        {slotDeliveryLabel(kind)}
      </Text>
    </View>
  );
}
