import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import type { CheckoutQuote } from '../../../api/checkout';
import { bookingDates, cartPreorder, dayCard, slotOpen, type CartPreorder, type PreorderSlot } from '../../../store/preorder';

// Fish delivery types (backend lib/preorders.ts cartSchedule). Pre-order fish
// (required): the customer must pick a day and time; "now or schedule" fish
// (optional): quick delivery or a picked time. Either way the whole cart,
// groceries included, comes together at that time from one shop.
type Schedule = NonNullable<CheckoutQuote['schedule']>;

export function scheduleSlots(schedule: Schedule): PreorderSlot[] {
  return schedule.slots.map((raw) => ({ id: raw.id, label: raw.label, startsMinute: raw.starts_minute, endsMinute: raw.ends_minute }));
}
// Days that still have a bookable slot (2 h+ ahead), today first.
export function openDates(slots: PreorderSlot[], now = new Date()): string[] {
  return bookingDates(now).filter((date) => slots.some((slot) => slotOpen(date, slot, now)));
}
// A chosen time is still valid for this cart: offered and not too soon.
export function scheduleChoiceValid(schedule: Schedule, chosen: CartPreorder | null, now = new Date()): boolean {
  if (!chosen) return !schedule.required;
  const slot = scheduleSlots(schedule).find((s) => s.id === chosen.slotId);
  return schedule.oneShop && !!slot && slotOpen(chosen.date, slot, now);
}

function Chip({ selected, disabled, onPress, children }: { selected: boolean; disabled?: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="radio" accessibilityState={{ selected, disabled }}
      className={`min-h-[44px] items-center justify-center rounded-xl border px-3 py-2 ${selected ? 'border-[#2457F5] bg-[#EEF3FF]' : 'border-gray-200 bg-white'} ${disabled ? 'opacity-40' : ''}`}>
      {children}
    </Pressable>
  );
}

export function ScheduleChooser({ schedule, chosen, estimatedMinutes, onChoose, now = new Date() }: {
  schedule: Schedule; chosen: CartPreorder | null; estimatedMinutes: number; onChoose: (slot: CartPreorder | null) => void; now?: Date;
}) {
  useLanguageRender();
  const slots = scheduleSlots(schedule);
  const dates = openDates(slots, now);
  const [picking, setPicking] = useState(schedule.required || !!chosen);
  const [day, setDay] = useState(chosen?.date ?? dates[0] ?? null);
  const showTimes = schedule.required || picking;

  if (!schedule.oneShop) {
    return schedule.required ? (
      <Text className="mt-3 rounded-xl bg-[#FFF4E5] px-3 py-2 text-[13px] font-semibold text-[#B45309]" testID="schedule-one-shop">
        {translateUI('ui.schedule_one_shop', undefined, 'Pre-order fish comes at a time you pick, from one shop. Remove items from other shops to book it.')}
      </Text>
    ) : null;
  }
  return (
    <View className="mt-3" testID="schedule-chooser">
      <Text className="text-[14px] font-bold text-ink">
        {schedule.required
          ? translateUI('ui.schedule_title_required', undefined, 'Pick a delivery time for your fish')
          : translateUI('ui.schedule_title_optional', undefined, 'When should we deliver?')}
      </Text>
      <Text className="mt-0.5 text-[12.5px] font-medium text-ink/55">
        {translateUI('ui.schedule_whole_cart', undefined, 'Everything in this cart comes together at that time.')}
      </Text>
      {!schedule.required && (
        <View className="mt-2 flex-row gap-2" accessibilityRole="radiogroup">
          <View className="flex-1"><Chip selected={!chosen && !picking} onPress={() => { setPicking(false); onChoose(null); }}>
            <Text className="text-[14px] font-bold text-ink">{translateUI('ui.fe18013d93d22f4f', undefined, 'Now')}</Text>
            <Text className="text-[12px] font-medium text-ink/55">{translateUI('ui.2c05f56843cb43f9', { value1: estimatedMinutes }, 'In {value1} mins')}</Text>
          </Chip></View>
          <View className="flex-1"><Chip selected={picking} onPress={() => setPicking(true)}>
            <Text className="text-[14px] font-bold text-ink">{translateUI('ui.schedule_pick', undefined, 'Pick a time')}</Text>
            <Text className="text-[12px] font-medium text-ink/55" numberOfLines={1}>{chosen?.label ?? translateUI('ui.schedule_pick_hint', undefined, 'Today or later')}</Text>
          </Chip></View>
        </View>
      )}
      {showTimes && (dates.length === 0 ? (
        <Text className="mt-2 text-[13px] font-semibold text-[#B45309]">{translateUI('ui.schedule_none', undefined, 'No delivery times are open right now. Please try again later.')}</Text>
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-2" contentContainerStyle={{ gap: 8 }} accessibilityRole="radiogroup">
            {dates.map((date) => {
              const card = dayCard(date, now);
              return (
                <Chip key={date} selected={day === date} onPress={() => setDay(date)}>
                  <Text className="text-[11px] font-semibold uppercase text-ink/55">{card.top}</Text>
                  <Text className="text-[15px] font-bold text-ink">{card.day} {card.month}</Text>
                </Chip>
              );
            })}
          </ScrollView>
          {day && (
            <View className="mt-2 flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
              {slots.map((slot) => (
                <Chip key={slot.id} selected={chosen?.date === day && chosen.slotId === slot.id} disabled={!slotOpen(day, slot, now)}
                  onPress={() => onChoose(cartPreorder(day, slot, now))}>
                  <Text className="text-[13.5px] font-semibold text-ink">{slot.label}</Text>
                </Chip>
              ))}
            </View>
          )}
          {schedule.required && !chosen && (
            <Text className="mt-2 text-[12.5px] font-semibold text-[#B45309]" testID="schedule-needed">
              {translateUI('ui.schedule_needed', undefined, 'Choose a time to continue.')}
            </Text>
          )}
        </>
      ))}
    </View>
  );
}
