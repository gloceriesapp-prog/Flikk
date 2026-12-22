import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
// Pre-order products (Product.preorder): pick the delivery day and slot
// before adding, cinema-booking style: five date cards from today, greyed out
// where the product needs more notice or no slot is left, then the slots for
// that day. The choice is the whole cart's delivery (store/preorder.ts); the
// item goes in at its bulk minimum.

import { useState } from 'react';
import { APP_FONT } from '../../theme/fonts';
import { Pressable, View } from 'react-native';
import { bookingDates, cartPreorder, dayCard, dayOpen, slotOpen, type CartPreorder } from '../../store/preorder';
import { usePreorders } from '../../screens/home/preorders/usePreorders';
import { usePreorderDayStore } from '../../store/usePreorderDayStore';

interface Props {
  minQty: number;
  unitLabel?: string;
  leadDays: number;
  value?: CartPreorder;
  onChange: (preorder: CartPreorder | undefined) => void;
}

const BLUE = '#155DFC';

export function ProductPreorderOptions({ minQty, unitLabel, leadDays, value, onChange }: Props) {
  useLanguageRender();
  const slots = usePreorders().data?.slots ?? [];
  const dates = bookingDates();
  const open = dates.filter((d) => dayOpen(d, leadDays, slots));
  const recentDay = usePreorderDayStore((s) => s.day);
  const setRecentDay = usePreorderDayStore((s) => s.setDay);
  // Prefer the cart day or the most recent selection if this product can make it.
  const [day, setDay] = useState(
    value && open.includes(value.date) ? value.date : recentDay && open.includes(recentDay) ? recentDay : open[0],
  );
  const slotId = day && value?.date === day ? value.slotId : undefined;
  const choose = (nextDay: string, nextSlotId: string | undefined) => {
    setDay(nextDay);
    setRecentDay(nextDay);
    const slot = slots.find((s) => s.id === nextSlotId && slotOpen(nextDay, s));
    onChange(slot ? cartPreorder(nextDay, slot) : undefined);
  };
  return (
    <View className="gap-3">
      <View style={{ backgroundColor: '#EAF2FF', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 }}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}
        style={{ fontFamily: APP_FONT.medium, fontSize: 14, lineHeight: 20, color: '#68716B' }}>
        <Text style={{ fontFamily: APP_FONT.semibold, color: '#101C10' }}>{translateUI("ui.4ced86a0426f95e8", undefined, "Note: ")}</Text>
        {translateUI("ui.3e72fbecb283bbb2", undefined, "Minimum ")}{unitLabel ? (minQty === 1 ? unitLabel : translateUI("ui.24dabfd00d919de8", {value1: minQty, value2: unitLabel}, "{value1} × {value2}")) : translateUI("ui.4040b7c06c4e8773", {value1: minQty, value2: minQty === 1 ? 'unit' : 'units'}, "{value1} {value2}")}
        {leadDays > 0 ? translateUI("ui.5b1c5b2d73e5eae0", {value1: leadDays}, " · {value1}-day advance booking.") : translateUI("ui.a94b047d5fb92c06", undefined, " · choose a delivery slot.")}
      </Text>
      </View>

      <Text className="text-[13px] font-semibold text-ink/60">{translateUI("ui.ad99c92449ae8127", undefined, "Pick a day")}</Text>
      <View className="flex-row" style={{ gap: 8 }}>
        {dates.map((d) => {
          const card = dayCard(d);
          const enabled = open.includes(d);
          const selected = enabled && d === day;
          return (
            <Pressable
              key={d}
              accessibilityRole="radio"
              accessibilityState={{ selected, disabled: !enabled }}
              accessibilityLabel={translateUI("ui.c8e49aa41a569cfb", {value1: card.top, value2: card.day, value3: card.month, value4: enabled ? '' : ', not available'}, "{value1} {value2} {value3}{value4}")}
              disabled={!enabled}
              onPress={() => choose(d, value?.slotId)}
              className="flex-1 items-center rounded-[14px] border py-2.5"
              style={{
                borderColor: selected ? BLUE : '#E5E7EB',
                backgroundColor: selected ? BLUE : enabled ? '#FFFFFF' : '#F3F4F6',
                opacity: enabled ? 1 : 0.45,
              }}
            >
              <Text className="text-[11px] font-semibold uppercase tracking-[0.5px]" style={{ color: selected ? '#FFFFFFCC' : '#6B7280' }}>{card.top}</Text>
              <Text className="mt-0.5 text-[20px] font-bold" style={{ color: selected ? '#FFFFFF' : '#101C10' }}>{card.day}</Text>
              <Text className="text-[11px]" style={{ color: selected ? '#FFFFFFCC' : '#6B7280' }}>{card.month}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text className="text-[13px] font-semibold text-ink/60">{translateUI("ui.ec116342c6998ca9", undefined, "Pick a time")}</Text>
      <View className="flex-row flex-wrap" style={{ gap: 8 }}>
        {slots.map((slot) => {
          const enabled = !!day && slotOpen(day, slot);
          const selected = enabled && slot.id === slotId;
          return (
            <Pressable
              key={slot.id}
              accessibilityRole="radio"
              accessibilityState={{ selected, disabled: !enabled }}
              disabled={!enabled}
              onPress={() => day && choose(day, slot.id)}
              className="items-center rounded-[12px] border px-3.5 py-2.5"
              style={{
                borderColor: selected ? BLUE : '#DADADA',
                backgroundColor: selected ? BLUE : '#FFFFFF',
                opacity: enabled ? 1 : 0.4,
              }}
            >
              <Text className="text-[13px] font-semibold" style={{ color: selected ? '#FFFFFF' : '#101C10' }}>{slot.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
