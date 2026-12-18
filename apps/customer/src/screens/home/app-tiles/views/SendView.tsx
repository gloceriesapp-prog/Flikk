import { StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../features/language/translate';
import { APP_FONT } from '../../../../theme/fonts';
import { TileHero } from './TileHero';

const STEPS = [
  ['1', 'Tell us the pick-up', 'A parcel, keys, documents or tiffin, from any address nearby.'],
  ['2', 'A rider collects it', 'Our delivery partner picks it up from your door.'],
  ['3', 'Dropped across town', 'Delivered to the address you choose, the same day.'],
] as const;

// Send (pick & drop), shown on Home in place. The service isn't live yet:
// this says what it will do and that it is coming soon; nothing can be booked.
export function SendView() {
  return <View style={styles.root}>
    <TileHero colors={['#1F2A44', '#3A4C7A']} pill="Coming soon" title="Send anything" subtitle="Pick & drop within Udupi: we collect from one address and deliver to another." />
    <View style={styles.steps}>
      {STEPS.map(([n, title, body]) => <View key={n} style={styles.step}>
        <View style={styles.number}><Text style={styles.numberText}>{n}</Text></View>
        <View style={styles.copy}>
          <Text style={styles.stepTitle}>{translateCopy(title)}</Text>
          <Text style={styles.stepBody}>{translateCopy(body)}</Text>
        </View>
      </View>)}
    </View>
    <Text style={styles.note}>{translateCopy('Pick & drop is not open for bookings yet. It will appear here first.')}</Text>
  </View>;
}

const styles = StyleSheet.create({
  root: { paddingBottom: 48 },
  steps: { marginHorizontal: 16, marginTop: 16, gap: 10 },
  step: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: '#F6F7F9', borderRadius: 18, padding: 14 },
  number: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#FFE234', borderWidth: 1.5, borderColor: '#1A1A1A', alignItems: 'center', justifyContent: 'center' },
  numberText: { fontFamily: APP_FONT.extrabold, fontSize: 15, color: '#1A1A1A' },
  copy: { flex: 1, gap: 2 },
  stepTitle: { fontFamily: APP_FONT.bold, fontSize: 15, color: '#1A1A1A' },
  stepBody: { fontFamily: APP_FONT.medium, fontSize: 13, lineHeight: 18, color: '#5E6470' },
  note: { marginHorizontal: 24, marginTop: 18, textAlign: 'center', fontFamily: APP_FONT.medium, fontSize: 12.5, lineHeight: 18, color: '#8A9099' },
});
