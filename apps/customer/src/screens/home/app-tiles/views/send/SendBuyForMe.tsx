import { ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppIcon } from '../../../../../components/AppIcon';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { BUY_FOR_ME_STEPS } from './sendContent';
import { SendSectionTitle } from './SendSectionTitle';
import { SEND, SEND_INSET } from './sendTheme';

// "Buy for me" in three tall step cards: a black STEP tag, a bold line, a
// short note and a big icon sitting in a soft circle at the bottom.
export function SendBuyForMe() {
  return <View>
    <SendSectionTitle hint="We shop at any store in town, so you don't have to">Introducing Buy for me</SendSectionTitle>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {BUY_FOR_ME_STEPS.map(item => <LinearGradient key={item.step} colors={SEND.sun} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
        <View style={styles.tag}><Text style={styles.tagText}>{item.step}</Text></View>
        <Text style={styles.title}>{translateCopy(item.title)}</Text>
        <Text style={styles.body}>{translateCopy(item.body)}</Text>
        <View style={styles.art}><AppIcon icon={item.icon} size={40} color={SEND.ink} strokeWidth={1.6} /></View>
      </LinearGradient>)}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: SEND_INSET, gap: 12 },
  card: { width: 168, height: 206, borderRadius: 22, borderCurve: 'continuous', padding: 14, overflow: 'hidden' },
  tag: { alignSelf: 'flex-start', backgroundColor: SEND.ink, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  tagText: { fontFamily: SEND.font.extrabold, fontSize: 10, letterSpacing: 0.6, color: SEND.yellow },
  title: { fontFamily: SEND.font.extrabold, fontSize: 19, lineHeight: 22, color: SEND.ink, marginTop: 8 },
  body: { fontFamily: SEND.font.medium, fontSize: 12, lineHeight: 16, color: SEND.inkSoft, marginTop: 4 },
  art: { position: 'absolute', right: -10, bottom: -10, width: 92, height: 92, borderRadius: 46, backgroundColor: 'rgba(255,255,255,0.55)', alignItems: 'center', justifyContent: 'center' },
});
