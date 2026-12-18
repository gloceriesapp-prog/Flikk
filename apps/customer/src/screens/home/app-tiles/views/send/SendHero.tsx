import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { SendParcelArt } from './SendParcelArt';
import { SEND, SEND_INSET } from './sendTheme';

// Top of Send: butter fading to white, a three-line promise with a yellow
// highlighter behind "Udupi", the parcel art, and a coming-soon strip.
export function SendHero() {
  return <LinearGradient colors={[SEND.cream, '#FFFFFF']} style={styles.hero}>
    <View style={styles.row}>
      <View style={styles.copy}>
        <View style={styles.badge}><Text style={styles.badgeText}>{translateCopy('GLO SEND')}</Text></View>
        <Text style={styles.title}>{translateCopy('Pick it up.')}</Text>
        <Text style={styles.title}>{translateCopy('Drop it off.')}</Text>
        <View style={styles.highlightRow}>
          <Text style={styles.title}>{translateCopy('Across ')}</Text>
          <View>
            <View style={styles.marker} />
            <Text style={styles.title}>{translateCopy('Udupi.')}</Text>
          </View>
        </View>
        <Text style={styles.body}>{translateCopy('Parcels, keys, tiffin or shopping, moved by our riders.')}</Text>
      </View>
      <SendParcelArt />
    </View>
    <View style={styles.strip}>
      <View style={styles.liveDot} />
      <Text style={styles.stripText}>{translateCopy('Coming soon to Udupi, Manipal & Kaup')}</Text>
    </View>
  </LinearGradient>;
}

const styles = StyleSheet.create({
  hero: { paddingTop: 18, paddingBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: SEND_INSET, gap: 6 },
  copy: { flex: 1, paddingBottom: 4 },
  badge: { alignSelf: 'flex-start', backgroundColor: SEND.ink, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, marginBottom: 10 },
  badgeText: { fontFamily: SEND.font.extrabold, fontSize: 11, letterSpacing: 1.6, color: SEND.yellow },
  title: { fontFamily: SEND.font.extrabold, fontSize: 30, lineHeight: 34, letterSpacing: -1, color: SEND.ink },
  highlightRow: { flexDirection: 'row', alignItems: 'flex-end' },
  marker: { position: 'absolute', left: -3, right: -3, bottom: 4, height: 13, borderRadius: 3, backgroundColor: SEND.yellow, transform: [{ rotate: '-1.5deg' }] },
  body: { fontFamily: SEND.font.medium, fontSize: 14, lineHeight: 20, color: SEND.inkSoft, marginTop: 10, paddingRight: 4 },
  strip: { alignSelf: 'center', marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: SEND.ink, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: SEND.yellow },
  stripText: { fontFamily: SEND.font.semibold, fontSize: 13, color: SEND.yellow },
});
