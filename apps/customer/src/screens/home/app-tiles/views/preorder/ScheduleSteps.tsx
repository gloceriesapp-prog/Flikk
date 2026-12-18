import { StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../../../components/AppIcon';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { SCHEDULE_STEPS } from './scheduleContent';
import { ScheduleSectionTitle } from './ScheduleSectionTitle';
import { SCHEDULE, SCHEDULE_INSET } from './scheduleTheme';

// How pre-order works: a vertical timeline with teal dots joined by a line.
export function ScheduleSteps() {
  return <>
    <ScheduleSectionTitle>How pre-order works</ScheduleSectionTitle>
    <View style={styles.list}>
      {SCHEDULE_STEPS.map((step, index) => <View key={step.title} style={styles.step}>
        <View style={styles.rail}>
          <View style={styles.dot}><AppIcon icon={step.icon} size={18} color="#FFFFFF" strokeWidth={2} /></View>
          {index < SCHEDULE_STEPS.length - 1 && <View style={styles.line} />}
        </View>
        <View style={styles.copy}>
          <Text style={styles.title}>{translateCopy(step.title)}</Text>
          <Text style={styles.body}>{translateCopy(step.body)}</Text>
        </View>
      </View>)}
    </View>
  </>;
}

const styles = StyleSheet.create({
  list: { marginHorizontal: SCHEDULE_INSET, backgroundColor: SCHEDULE.mist, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: SCHEDULE.line },
  step: { flexDirection: 'row', gap: 12 },
  rail: { alignItems: 'center', width: 36 },
  dot: { width: 36, height: 36, borderRadius: 18, backgroundColor: SCHEDULE.teal, alignItems: 'center', justifyContent: 'center' },
  line: { flex: 1, width: 2, minHeight: 18, backgroundColor: SCHEDULE.line, marginVertical: 2 },
  copy: { flex: 1, paddingBottom: 14, paddingTop: 2 },
  title: { fontFamily: SCHEDULE.font.bold, fontSize: 15, color: SCHEDULE.ink },
  body: { fontFamily: SCHEDULE.font.medium, fontSize: 12.5, color: SCHEDULE.inkSoft, marginTop: 2 },
});
