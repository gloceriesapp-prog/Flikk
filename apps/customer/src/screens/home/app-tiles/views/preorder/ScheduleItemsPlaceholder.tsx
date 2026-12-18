import { StyleSheet, View } from 'react-native';
import { PackageIcon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../../../components/AppIcon';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { ScheduleSectionTitle } from './ScheduleSectionTitle';
import { SCHEDULE, SCHEDULE_INSET } from './scheduleTheme';

// Where pre-order items will be listed once they are added.
export function ScheduleItemsPlaceholder() {
  return <>
    <ScheduleSectionTitle>Items to pre-order</ScheduleSectionTitle>
    <View style={styles.box}>
      <View style={styles.icon}><AppIcon icon={PackageIcon} size={26} color={SCHEDULE.teal} strokeWidth={1.8} /></View>
      <Text style={styles.title}>{translateCopy('Pre-order items are on their way')}</Text>
      <Text style={styles.body}>{translateCopy('Shops near you are adding things you can book ahead. They will show up here.')}</Text>
    </View>
  </>;
}

const styles = StyleSheet.create({
  box: { marginHorizontal: SCHEDULE_INSET, borderRadius: 20, borderWidth: 1.5, borderStyle: 'dashed', borderColor: SCHEDULE.teal, backgroundColor: SCHEDULE.tealSoft, padding: 20, alignItems: 'center', gap: 6 },
  icon: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  title: { fontFamily: SCHEDULE.font.bold, fontSize: 15, color: SCHEDULE.ink, textAlign: 'center' },
  body: { fontFamily: SCHEDULE.font.medium, fontSize: 12.5, lineHeight: 18, color: SCHEDULE.inkSoft, textAlign: 'center' },
});
