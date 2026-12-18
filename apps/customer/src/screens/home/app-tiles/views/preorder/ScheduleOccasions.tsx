import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppIcon } from '../../../../../components/AppIcon';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { SCHEDULE_OCCASIONS } from './scheduleContent';
import { ScheduleSectionTitle } from './ScheduleSectionTitle';
import { SCHEDULE, SCHEDULE_INSET } from './scheduleTheme';

// Occasions as a 2x2 grid of soft gradient cards with a big icon peeking
// from the corner.
export function ScheduleOccasions() {
  return <>
    <ScheduleSectionTitle>Plan for an occasion</ScheduleSectionTitle>
    <View style={styles.grid}>
      {SCHEDULE_OCCASIONS.map(item => <LinearGradient key={item.id} colors={item.tint} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
        <Text style={styles.title}>{translateCopy(item.title)}</Text>
        <Text style={styles.body}>{translateCopy(item.body)}</Text>
        <View style={styles.art}><AppIcon icon={item.icon} size={44} color={SCHEDULE.ink} strokeWidth={1.5} /></View>
      </LinearGradient>)}
    </View>
  </>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: SCHEDULE_INSET },
  card: { width: '48.4%', height: 142, borderRadius: 20, borderCurve: 'continuous', padding: 14, overflow: 'hidden' },
  title: { fontFamily: SCHEDULE.font.extrabold, fontSize: 16, lineHeight: 19, color: SCHEDULE.ink },
  body: { fontFamily: SCHEDULE.font.medium, fontSize: 12, lineHeight: 16, color: SCHEDULE.inkSoft, marginTop: 4, paddingRight: 20 },
  art: { position: 'absolute', right: -8, bottom: -8, width: 70, height: 70, borderRadius: 35, backgroundColor: 'rgba(255,255,255,0.55)', alignItems: 'center', justifyContent: 'center' },
});
