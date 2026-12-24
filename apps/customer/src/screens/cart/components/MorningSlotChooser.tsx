import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
// Milk, bread, fish…: when the whole cart can go in a morning slot (the quote
// lists morningSlots, backend lib/preorders.ts), the customer picks quick
// delivery now or the next open morning slot from the same shop.
import { Pressable, View } from 'react-native';
import type { CheckoutQuote } from '../../../api/checkout';
import { bookingDates, cartPreorder, slotOpen, type CartPreorder, type PreorderSlot } from '../../../store/preorder';

export function nextMorningSlot(slots: NonNullable<CheckoutQuote['morningSlots']>, now = new Date()): CartPreorder | null {
  for (const date of bookingDates(now)) {
    for (const raw of slots) {
      const slot: PreorderSlot = { id: raw.id, label: raw.label, startsMinute: raw.starts_minute, endsMinute: raw.ends_minute };
      if (slotOpen(date, slot, now)) return cartPreorder(date, slot, now);
    }
  }
  return null;
}

function Option({ title, subtitle, selected, onPress }: { title: string; subtitle: string; selected: boolean; onPress: () => void }) {
  useLanguageRender();
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected }}
      className={`min-h-[56px] flex-1 justify-center rounded-xl border px-3 py-2 ${selected ? 'border-[#F81947] bg-[#FFF0F3]' : 'border-gray-200 bg-white'}`}>
      <Text className="text-[14px] font-bold text-ink" numberOfLines={1}>{title}</Text>
      <Text className="mt-0.5 text-[12px] font-medium text-ink/55" numberOfLines={1}>{subtitle}</Text>
    </Pressable>
  );
}

export function MorningSlotChooser({ morning, chosen, estimatedMinutes, onChoose }: {
  morning: CartPreorder; chosen: CartPreorder | null; estimatedMinutes: number; onChoose: (slot: CartPreorder | null) => void;
}) {
  useLanguageRender();
  return (
    <View className="flex-row gap-2" style={{ marginVertical: 8 }} accessibilityRole="radiogroup">
      <Option title={translateUI("ui.fe18013d93d22f4f", undefined, "Now")} subtitle={translateUI("ui.2c05f56843cb43f9", {value1: estimatedMinutes}, "In {value1} mins")} selected={!chosen} onPress={() => onChoose(null)} />
      <Option title={translateUI("ui.4ee2a37b93596023", undefined, "Morning slot")} subtitle={morning.label} selected={chosen?.slotId === morning.slotId && chosen.date === morning.date} onPress={() => onChoose(morning)} />
    </View>
  );
}
