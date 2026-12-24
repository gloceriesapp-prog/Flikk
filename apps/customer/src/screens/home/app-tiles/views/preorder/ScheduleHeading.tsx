import { StyleSheet, View } from 'react-native';
import { Calendar03Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../../../components/AppIcon';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { DELIVERY_SLOTS, scheduleDays } from './scheduleSlots';
import { useScheduleStore } from './useScheduleStore';
import { SCHEDULE } from './scheduleTheme';

// The header's first line in pre-order mode: no "minutes away", just the
// plan, with the picked day and slot in an amber chip.
export function ScheduleHeading({ light }: { light: boolean }) {
  const dayIndex = useScheduleStore(state => state.dayIndex);
  const slotId = useScheduleStore(state => state.slot);
  const day = scheduleDays(new Date())[dayIndex];
  const slot = DELIVERY_SLOTS.find(item => item.id === slotId)!;
  const ink = light ? SCHEDULE.ink : '#FFFFFF';
  return <View style={styles.row}>
    <Text accessibilityRole="header" style={[styles.title, { color: ink }]}>{translateCopy('Schedule your order')}</Text>
    <View style={styles.chip}>
      <AppIcon icon={Calendar03Icon} size={13} color={SCHEDULE.tealDeep} strokeWidth={2.2} />
      <Text style={styles.chipText}>{`${translateCopy(day?.label ?? 'Tomorrow')} · ${translateCopy(slot.label)} ${slot.window}`}</Text>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  row: { gap: 6, marginBottom: 2 },
  title: { fontFamily: SCHEDULE.font.extrabold, fontSize: 22, lineHeight: 27, letterSpacing: -0.4 },
  chip: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: SCHEDULE.amber, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  chipText: { fontFamily: SCHEDULE.font.bold, fontSize: 12, color: SCHEDULE.tealDeep },
});
