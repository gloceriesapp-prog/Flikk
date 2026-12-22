import { StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../features/language/translate';
import { IconlyCalendar } from './icons/IconlyCalendar';

// Pre-order fish use the tomorrow label; other fish keep their usual ETA.
export function slotDeliveryLabel(): string {
  return translateUI('ui.slot_delivery_tomorrow', undefined, 'Tomorrow morning');
}

export function SlotDeliveryTag({ onDark = false }: { onDark?: boolean }) {
  useLanguageRender();
  const color = onDark ? '#FFFFFF' : '#20252D';
  return (
    <View className="self-stretch gap-1.5">
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={{ alignSelf: 'center', width: 32, height: StyleSheet.hairlineWidth, backgroundColor: onDark ? 'rgba(255,255,255,0.3)' : '#D8DBE1' }} />
      <View className="flex-row items-center gap-1">
        <IconlyCalendar size={16} color={color} />
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}
          className="min-w-0 flex-shrink text-[12px] font-semibold leading-[17px]" style={{ color }}>
          {slotDeliveryLabel()}
        </Text>
      </View>
    </View>
  );
}
