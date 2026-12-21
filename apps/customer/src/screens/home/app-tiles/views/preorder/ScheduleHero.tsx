import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { TILE_TYPE } from '../shared/tileType';
import { useVerticalConfig } from '../../useVerticals';
import { SCHEDULE, SCHEDULE_INSET } from './scheduleTheme';

// Top of the pre-order page: teal fading to mist, a two-line promise and a
// drawn tear-off calendar page with the amber pin.
export function ScheduleHero() {
  const { hero, palette } = useVerticalConfig('preorder');
  return <LinearGradient colors={[palette.header, palette.card]} locations={[0, 0.95]} style={styles.hero}>
    <View style={styles.copy}>
      <Text style={[styles.kicker, { color: SCHEDULE.tealDeep }]}>{translateCopy(hero.kicker ?? 'PLAN AHEAD')}</Text>
      <Text style={[styles.title, { color: palette.ink }]}>{translateCopy(hero.title ?? 'Order today,')}</Text>
      <Text style={[styles.title, { color: palette.accent }]}>{translateCopy(hero.accentTitle ?? 'get it on your day.')}</Text>
      <Text style={styles.body}>{translateCopy(hero.body ?? 'For festivals, functions and the weekly basics.')}</Text>
    </View>
    <View style={styles.calendar} accessible={false}>
      <View style={styles.rings}>{[0, 1].map(i => <View key={i} style={styles.ring} />)}</View>
      <View style={styles.calTop}><Text style={styles.calMonth}>{translateCopy('YOUR DAY')}</Text></View>
      <Text style={styles.calDay}>✓</Text>
      <View style={styles.pin} />
    </View>
  </LinearGradient>;
}

const styles = StyleSheet.create({
  hero: { paddingHorizontal: SCHEDULE_INSET, paddingTop: 22, paddingBottom: 26, flexDirection: 'row', alignItems: 'center', gap: 10 },
  copy: { flex: 1 },
  kicker: { ...TILE_TYPE.kicker, color: SCHEDULE.tealDeep, marginBottom: 6 },
  title: { ...TILE_TYPE.hero, color: SCHEDULE.ink },
  accent: { color: SCHEDULE.teal },
  body: { ...TILE_TYPE.body, color: SCHEDULE.inkSoft, marginTop: 8 },
  calendar: { width: 104, height: 112, borderRadius: 18, backgroundColor: '#FFFFFF', alignItems: 'center', overflow: 'visible', transform: [{ rotate: '6deg' }],
    shadowColor: '#032A32', shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  rings: { position: 'absolute', top: -8, flexDirection: 'row', gap: 36, zIndex: 2 },
  ring: { width: 10, height: 20, borderRadius: 5, backgroundColor: SCHEDULE.tealDeep },
  calTop: { alignSelf: 'stretch', height: 32, borderTopLeftRadius: 18, borderTopRightRadius: 18, backgroundColor: SCHEDULE.amber, alignItems: 'center', justifyContent: 'center' },
  calMonth: { fontFamily: SCHEDULE.font.extrabold, fontSize: 11, letterSpacing: 1.4, color: SCHEDULE.tealDeep },
  calDay: { fontFamily: SCHEDULE.font.extrabold, fontSize: 46, lineHeight: 58, color: SCHEDULE.teal },
  pin: { position: 'absolute', right: -8, bottom: -8, width: 26, height: 26, borderRadius: 13, backgroundColor: SCHEDULE.amber, borderWidth: 3, borderColor: '#FFFFFF' },
});
