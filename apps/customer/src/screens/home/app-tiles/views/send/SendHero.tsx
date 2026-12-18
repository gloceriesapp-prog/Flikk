import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { SendParcelArt } from './SendParcelArt';
import { SEND, SEND_INSET } from './sendTheme';

// Top of Send: butter fading to white, a big two-line promise, the parcel
// art, and a "coming soon" strip (bookings open later).
export function SendHero() {
  return <LinearGradient colors={[SEND.cream, '#FFFFFF']} style={styles.hero}>
    <View style={styles.row}>
      <View style={styles.copy}>
        <Text style={styles.kicker}>{translateCopy('GLO SEND')}</Text>
        <Text style={styles.title}>{translateCopy('Pick, buy or drop.')}</Text>
        <Text style={[styles.title, styles.titleAccent]}>{translateCopy('Anywhere in Udupi.')}</Text>
      </View>
      <SendParcelArt />
    </View>
    <View style={styles.strip}>
      <View style={styles.liveDot} />
      <Text style={styles.stripText}>{translateCopy('Coming soon · Riders across Udupi, Manipal & Kaup')}</Text>
    </View>
  </LinearGradient>;
}

const styles = StyleSheet.create({
  hero: { paddingTop: 20, paddingBottom: 14 },
  row: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: SEND_INSET, gap: 8 },
  copy: { flex: 1, paddingBottom: 8 },
  kicker: { fontFamily: SEND.font.extrabold, fontSize: 12, letterSpacing: 2, color: SEND.inkSoft, marginBottom: 6 },
  title: { fontFamily: SEND.font.extrabold, fontSize: 27, lineHeight: 31, letterSpacing: -0.7, color: SEND.ink },
  titleAccent: { color: '#B07A00' },
  strip: { alignSelf: 'center', marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: SEND.ink, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: SEND.yellow },
  stripText: { fontFamily: SEND.font.semibold, fontSize: 12.5, color: SEND.yellow },
});
