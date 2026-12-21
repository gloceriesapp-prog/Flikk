import { actionColors } from '../../../theme/tokens';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { DeliverySwitch, scheduleSlots, tomorrowDate, tomorrowSlots } from './delivery-switch';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import type { CheckoutQuote } from '../../../api/checkout';
import { cartPreorder, dayCard, type CartPreorder } from '../../../store/preorder';

export { scheduleChoiceValid, scheduleSlots } from './delivery-switch';

// Delivery card's Now / Schedule switch (backend lib/preorders.ts
// cartSchedule). Now = our quick estimate; Schedule = one of tomorrow's slots,
// the whole cart together. Pre-order-only fish can't go Now; a cart from
// several shops can't be scheduled. Either way the switch still shows, with
// the side that doesn't apply greyed and a line saying why.
type Schedule = NonNullable<CheckoutQuote['schedule']>;

const BRAND = actionColors.fill;

function SlotChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected }}
      className="min-h-[44px] items-center justify-center rounded-xl border px-3 py-2"
      style={{ borderColor: selected ? BRAND : '#E5E7EB', backgroundColor: selected ? '#FFF0F3' : '#FFFFFF' }}>
      <Text className="text-[13.5px] font-semibold" style={{ color: selected ? BRAND : '#1F2937' }}>{label}</Text>
    </Pressable>
  );
}

// nowClosed: the shop (or ordering) is closed right now, so only Schedule.
export function ScheduleChooser({ schedule, chosen, estimatedMinutes, onChoose, nowClosed = false, now = new Date() }: {
  schedule: Schedule; chosen: CartPreorder | null; estimatedMinutes: number; onChoose: (slot: CartPreorder | null) => void; nowClosed?: boolean; now?: Date;
}) {
  useLanguageRender();
  const date = tomorrowDate(now);
  const slots = tomorrowSlots(scheduleSlots(schedule), now);
  const chosenSlot = chosen?.date === date ? slots.find((slot) => slot.id === chosen.slotId) : undefined;
  const [picking, setPicking] = useState(schedule.required || !!chosen);
  const mustSchedule = schedule.required || nowClosed;
  const showSlots = schedule.oneShop && (mustSchedule || picking);

  if (!schedule.oneShop && schedule.required) {
    return (
      <Text className="mt-3 rounded-xl bg-[#FFF4E5] px-3 py-2 text-[13px] font-semibold text-[#B45309]" testID="schedule-one-shop">
        {translateUI('ui.schedule_one_shop', undefined, 'Pre-order fish comes at a time you pick, from one shop. Remove items from other shops to book it.')}
      </Text>
    );
  }
  const card = dayCard(date, now);
  const note = nowClosed && schedule.oneShop
    ? translateUI('ui.schedule_now_closed', undefined, 'The shop is closed now. Schedule your delivery for tomorrow.')
    : schedule.required
    ? translateUI('ui.schedule_now_unavailable', undefined, 'Pre-order fish comes tomorrow. Remove it for delivery now.')
    : !schedule.oneShop
      ? translateUI('ui.schedule_one_shop_only', undefined, 'Scheduling works when all items are from one shop.')
      : null;
  return (
    <View style={{ marginVertical: 8 }} testID="schedule-chooser">
      <DeliverySwitch scheduled={showSlots} nowMinutes={estimatedMinutes}
        laterHint={chosenSlot?.label ?? translateUI('ui.schedule_hint_tomorrow', undefined, 'TMRW')}
        nowDisabled={mustSchedule} laterDisabled={!schedule.oneShop}
        onNow={() => { setPicking(false); onChoose(null); }} onLater={() => setPicking(true)} />
      {note ? <Text className="mt-2 text-[12.5px] font-medium text-ink/60" testID="schedule-note">{note}</Text> : null}
      {showSlots && (
        <View className="mt-3" testID="schedule-slots">
          <Text className="text-[13px] font-semibold text-ink/60">
            {translateUI('ui.schedule_tomorrow_heading', { value1: card.day, value2: card.month }, 'Tomorrow, {value1} {value2} · everything in this cart comes together')}
          </Text>
          {slots.length === 0 ? (
            <Text className="mt-2 text-[13px] font-semibold text-[#B45309]">
              {translateUI('ui.schedule_none', undefined, 'No delivery times are open right now. Please try again later.')}
            </Text>
          ) : (
            <View className="mt-2 flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
              {slots.map((slot) => (
                <SlotChip key={slot.id} label={slot.label} selected={chosenSlot?.id === slot.id}
                  onPress={() => onChoose(cartPreorder(date, slot, now))} />
              ))}
            </View>
          )}
          {mustSchedule && !chosenSlot && (
            <Text className="mt-2 text-[12.5px] font-semibold text-[#B45309]" testID="schedule-needed">
              {translateUI('ui.schedule_needed', undefined, 'Choose a time to continue.')}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}
