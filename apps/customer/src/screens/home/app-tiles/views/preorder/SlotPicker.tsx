import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppIcon } from '../../../../../components/AppIcon';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { DELIVERY_SLOTS } from './scheduleSlots';
import { ScheduleSectionTitle } from './ScheduleSectionTitle';
import { useScheduleStore } from './useScheduleStore';
import { SCHEDULE, SCHEDULE_INSET } from './scheduleTheme';

// Three delivery windows as sky-coloured cards (sunrise, noon, sunset);
// the picked one gets a teal ring and a tick.
export function SlotPicker() {
  const picked = useScheduleStore(state => state.slot);
  const pickSlot = useScheduleStore(state => state.pickSlot);
  return <>
    <ScheduleSectionTitle>Choose a delivery slot</ScheduleSectionTitle>
    <View style={styles.row}>
      {DELIVERY_SLOTS.map(slot => {
        const active = slot.id === picked;
        return <Pressable key={slot.id} accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={`${slot.label} ${slot.window}`}
          onPress={() => pickSlot(slot.id)} style={styles.cell}>
          <LinearGradient colors={slot.tint} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={[styles.card, active && styles.active]}>
            <AppIcon icon={slot.icon} size={30} color={SCHEDULE.ink} strokeWidth={1.7} />
            <Text style={styles.label}>{translateCopy(slot.label)}</Text>
            <Text style={styles.window}>{slot.window}</Text>
            {active && <View style={styles.tick}><Text style={styles.tickText}>✓</Text></View>}
          </LinearGradient>
        </Pressable>;
      })}
    </View>
  </>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10, paddingHorizontal: SCHEDULE_INSET },
  cell: { flex: 1 },
  card: { borderRadius: 18, borderCurve: 'continuous', paddingVertical: 14, alignItems: 'center', gap: 4, borderWidth: 2, borderColor: 'transparent' },
  active: { borderColor: SCHEDULE.teal },
  label: { fontFamily: SCHEDULE.font.bold, fontSize: 14, color: SCHEDULE.ink, marginTop: 4 },
  window: { fontFamily: SCHEDULE.font.semibold, fontSize: 12, color: SCHEDULE.inkSoft },
  tick: { position: 'absolute', top: 6, right: 6, width: 20, height: 20, borderRadius: 10, backgroundColor: SCHEDULE.teal, alignItems: 'center', justifyContent: 'center' },
  tickText: { fontFamily: SCHEDULE.font.extrabold, fontSize: 12, color: '#FFFFFF' },
});
