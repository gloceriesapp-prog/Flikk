import { StyleSheet } from 'react-native';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { SCHEDULE, SCHEDULE_INSET } from './scheduleTheme';

export function ScheduleSectionTitle({ children }: { children: string }) {
  return <Text accessibilityRole="header" style={styles.title}>{translateCopy(children)}</Text>;
}

const styles = StyleSheet.create({
  title: { fontFamily: SCHEDULE.font.extrabold, fontSize: 19, letterSpacing: -0.3, color: SCHEDULE.ink, marginHorizontal: SCHEDULE_INSET, marginTop: 24, marginBottom: 12 },
});
