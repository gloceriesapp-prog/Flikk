import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppIcon } from '../../../../../components/AppIcon';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { SEND_PROMOS } from './sendContent';
import { TileSectionTitle } from '../shared/TileSectionTitle';
import { TILE_TYPE } from '../shared/tileType';
import { SEND, SEND_INSET } from './sendTheme';

// "More from Send": wide sunny cards, each with a question, a line, a
// black pill and a big icon breaking out of the right edge.
export function SendPromos() {
  const { width } = useWindowDimensions();
  const cardWidth = Math.round(width * 0.78);
  return <View>
    <TileSectionTitle subtitle="New ways to save a trip">More from Send</TileSectionTitle>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={cardWidth + 12} contentContainerStyle={styles.row}>
      {SEND_PROMOS.map(promo => <LinearGradient key={promo.id} colors={promo.tint} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.card, { width: cardWidth }]}>
        <View style={styles.copy}>
          <Text style={styles.title}>{translateCopy(promo.title)}</Text>
          <Text style={styles.body}>{translateCopy(promo.body)}</Text>
          <View style={styles.pill}><Text style={styles.pillText}>{translateCopy('Coming soon')}</Text></View>
        </View>
        <View style={styles.art}><AppIcon icon={promo.icon} size={64} color={SEND.ink} strokeWidth={1.4} /></View>
      </LinearGradient>)}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: SEND_INSET, gap: 12 },
  card: { height: 158, borderRadius: 24, borderCurve: 'continuous', padding: 18, flexDirection: 'row', overflow: 'hidden' },
  copy: { flex: 1, justifyContent: 'space-between', paddingRight: 8 },
  title: { ...TILE_TYPE.cardTitle, color: SEND.ink },
  body: { ...TILE_TYPE.body, color: SEND.inkSoft },
  pill: { alignSelf: 'flex-start', backgroundColor: SEND.ink, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
  pillText: { fontFamily: SEND.font.bold, fontSize: 13, color: '#FFFFFF' },
  art: { width: 96, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }], marginRight: -18 },
});
