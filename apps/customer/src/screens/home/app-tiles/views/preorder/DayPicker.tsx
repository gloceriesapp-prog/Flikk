import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { scheduleDays } from './scheduleSlots';
import { ScheduleSectionTitle } from './ScheduleSectionTitle';
import { useScheduleStore } from './useScheduleStore';
import { SCHEDULE, SCHEDULE_INSET } from './scheduleTheme';

// A row of date tiles for the next week; the picked one turns teal.
export function DayPicker() {
  const days = useMemo(() => scheduleDays(new Date()), []);
  const picked = useScheduleStore(state => state.dayIndex);
  const pickDay = useScheduleStore(state => state.pickDay);
  return <>
    <ScheduleSectionTitle>Pick a day</ScheduleSectionTitle>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {days.map((day, index) => {
        const active = index === picked;
        return <Pressable key={day.key} accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={`${day.label} ${day.day} ${day.month}`}
          onPress={() => pickDay(index)} style={[styles.tile, active && styles.active]}>
          <Text style={[styles.weekday, active && styles.activeText]}>{translateCopy(day.label)}</Text>
          <Text style={[styles.day, active && styles.activeText]}>{day.day}</Text>
          <Text style={[styles.month, active && styles.activeMonth]}>{translateCopy(day.month)}</Text>
        </Pressable>;
      })}
    </ScrollView>
  </>;
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: SCHEDULE_INSET, gap: 10 },
  tile: { width: 72, paddingVertical: 10, borderRadius: 18, backgroundColor: SCHEDULE.mist, borderWidth: 1.5, borderColor: SCHEDULE.line, alignItems: 'center', gap: 1 },
  active: { backgroundColor: SCHEDULE.teal, borderColor: SCHEDULE.tealDeep },
  weekday: { fontFamily: SCHEDULE.font.semibold, fontSize: 11.5, color: SCHEDULE.inkSoft },
  day: { fontFamily: SCHEDULE.font.extrabold, fontSize: 24, lineHeight: 28, color: SCHEDULE.ink },
  month: { fontFamily: SCHEDULE.font.semibold, fontSize: 11, color: SCHEDULE.inkSoft },
  activeText: { color: '#FFFFFF' },
  activeMonth: { color: SCHEDULE.amber },
});
