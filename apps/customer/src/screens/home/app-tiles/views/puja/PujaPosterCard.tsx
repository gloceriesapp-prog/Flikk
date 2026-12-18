import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { APP_FONT } from '../../../../../theme/fonts';
import type { PujaCard } from './pujaCards';

// A poster card: sandalwood glow, a drawn brass diya with its flame, and a
// big line of copy. Plain views, no image asset.
export function PujaPosterCard({ card, width, height }: { card: Extract<PujaCard, { kind: 'poster' }>; width: number; height: number }) {
  return <LinearGradient colors={card.palette.card} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.card, { width, height }]}>
    <View style={styles.halo} />
    <Text style={[styles.kicker, { color: card.palette.ink }]}>{translateCopy(card.kicker)}</Text>
    <Text style={[styles.title, { color: card.palette.ink }]}>{translateCopy(card.title)}</Text>
    <Text style={[styles.body, { color: card.palette.ink }]}>{translateCopy(card.body)}</Text>
    <View style={styles.diya} accessible={false}>
      <View style={styles.flameGlow} />
      <View style={styles.flame} />
      <View style={styles.bowl} />
      <View style={styles.base} />
    </View>
    {[18, 64, 112, 160].map((left, i) => <View key={left} style={[styles.petal, { left, bottom: 22 + (i % 2) * 14 }]} />)}
  </LinearGradient>;
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, borderCurve: 'continuous', overflow: 'hidden', padding: 18 },
  halo: { position: 'absolute', right: -60, top: -40, width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255,255,255,0.35)' },
  kicker: { fontFamily: APP_FONT.extrabold, fontSize: 11, letterSpacing: 1.6, opacity: 0.75 },
  title: { fontFamily: APP_FONT.extrabold, fontSize: 26, lineHeight: 30, letterSpacing: -0.6, marginTop: 8 },
  body: { fontFamily: APP_FONT.medium, fontSize: 13.5, lineHeight: 18, marginTop: 8, opacity: 0.85 },
  diya: { position: 'absolute', right: 22, bottom: 56, width: 110, height: 110, alignItems: 'center', justifyContent: 'flex-end' },
  flameGlow: { position: 'absolute', top: 0, width: 70, height: 70, borderRadius: 35, backgroundColor: 'rgba(255,214,10,0.45)' },
  flame: { position: 'absolute', top: 14, width: 22, height: 38, borderTopLeftRadius: 11, borderTopRightRadius: 11, borderBottomLeftRadius: 14, borderBottomRightRadius: 14, backgroundColor: '#FF9F1C', transform: [{ rotate: '8deg' }] },
  bowl: { width: 104, height: 40, borderBottomLeftRadius: 52, borderBottomRightRadius: 52, backgroundColor: '#B8741A', borderTopWidth: 6, borderTopColor: '#E6A53A' },
  base: { width: 46, height: 10, borderRadius: 4, backgroundColor: '#8A5410', marginTop: 2 },
  petal: { position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: '#FFFFFF', opacity: 0.85, borderWidth: 2, borderColor: '#FFC94D' },
});
