import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { DEALS_STRIPE } from './dealsShowcaseLayout';

// Striped backdrop for the whole section: blue and white stripes that fade
// to white, so the header band carries on behind the cards.
export function DealsStripes() {
  const { width } = useWindowDimensions();
  const count = Math.ceil(width / (DEALS_STRIPE.width * 2)) + 1;
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <View style={styles.stripes}>{Array.from({ length: count }, (_, i) => <View key={i} style={styles.stripe} />)}</View>
    <LinearGradient colors={['rgba(255,255,255,0)', '#FFFFFF']} locations={[0.15, 0.62]} style={StyleSheet.absoluteFill} />
  </View>;
}

// Header band: bold title on the left; a pill, headline and delivery time on the right.
export function DealsHeader({ minutes }: { minutes: number }) {
  return <View style={styles.header}>
    <View style={styles.titleBlock}>
      <Text style={styles.kicker}>{translateCopy("TODAY'S")}</Text>
      <Text style={styles.title}>{translateCopy('BEST DEALS')}</Text>
      <View style={styles.badge}><Text style={styles.badgeText}>{translateCopy('on Gloceries')}</Text></View>
    </View>
    <View style={styles.copy}>
      <View style={styles.pill}><Text style={styles.pillText}>{translateCopy('Limited time!')}</Text></View>
      <Text style={styles.headline}>{translateCopy('Big savings, small prices.')}</Text>
      <Text style={styles.delivery}>{translateCopy('Delivered in')} <Text style={styles.minutes}> {minutes} </Text> {translateCopy('minutes!')}</Text>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  stripes: { flexDirection: 'row', height: '100%', gap: DEALS_STRIPE.width },
  stripe: { width: DEALS_STRIPE.width, height: '100%', backgroundColor: DEALS_STRIPE.color },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 18, paddingBottom: 14, gap: 12 },
  titleBlock: { width: '42%' },
  kicker: { color: '#101C10', fontSize: 18, lineHeight: 20, fontWeight: '900' },
  title: { color: '#155DFC', fontSize: 26, lineHeight: 28, fontWeight: '900' },
  badge: { alignSelf: 'flex-start', marginTop: 4, backgroundColor: '#FDEE00', borderRadius: 6, borderWidth: 1.5, borderColor: '#101C10', paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { color: '#101C10', fontSize: 12, fontWeight: '800' },
  copy: { flex: 1, gap: 4 },
  pill: { alignSelf: 'flex-start', backgroundColor: '#155DFC', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  pillText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  headline: { color: '#101C10', fontSize: 17, lineHeight: 21, fontWeight: '800' },
  delivery: { color: '#101C10', fontSize: 12, fontWeight: '600' },
  minutes: { color: '#FFFFFF', backgroundColor: '#F81947', fontWeight: '800' },
});
