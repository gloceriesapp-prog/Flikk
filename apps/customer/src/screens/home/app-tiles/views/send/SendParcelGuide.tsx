import { ScrollView, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../../../components/AppIcon';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { PARCEL_PREPARATION_STEPS } from './sendContent';
import { TileSectionTitle } from '../shared/TileSectionTitle';
import { SEND, SEND_INSET } from './sendTheme';

export function SendParcelGuide() {
  return <View>
    <TileSectionTitle subtitle="Three simple steps for an easy handover">How to prepare your parcel</TileSectionTitle>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {PARCEL_PREPARATION_STEPS.map(item => <View key={item.step} style={[styles.card, { backgroundColor: item.tint }]}>
        <View style={styles.topRow}>
          <View style={styles.tag}><Text style={styles.tagText}>{translateCopy(item.step)}</Text></View>
          <AppIcon icon={item.icon} size={30} color={SEND.ink} strokeWidth={1.7} />
        </View>
        <Text style={styles.title}>{translateCopy(item.title)}</Text>
        <Text style={styles.body}>{translateCopy(item.body)}</Text>
      </View>)}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: SEND_INSET, gap: 10 },
  card: { width: 180, minHeight: 176, borderRadius: 18, borderCurve: 'continuous', padding: 14 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tag: { backgroundColor: SEND.ink, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  tagText: { fontFamily: SEND.font.semibold, fontSize: 10, letterSpacing: 0.5, color: '#FFFFFF' },
  title: { fontFamily: SEND.font.semibold, fontSize: 16, lineHeight: 21, color: SEND.ink, marginTop: 12 },
  body: { fontFamily: SEND.font.medium, fontSize: 13, lineHeight: 19, color: '#585B63', marginTop: 6 },
});
