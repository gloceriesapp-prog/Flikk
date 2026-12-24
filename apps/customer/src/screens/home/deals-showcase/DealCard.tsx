import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppImage } from '../../../components/AppImage';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import type { DealCardItem } from './dealCards';
import { DEAL_CARD_TINTS } from './dealsShowcaseLayout';

// One tall deal card: big product photo, the name in heavy capitals, and the
// saving in a white box with a hard black offset shadow on a coloured band.
export const DealCard = memo(function DealCard({ item, index, width, height, onPress }: {
  item: DealCardItem; index: number; width: number; height: number; onPress: (item: DealCardItem) => void;
}) {
  const tint = DEAL_CARD_TINTS[index % DEAL_CARD_TINTS.length];
  return <Pressable accessibilityRole="button" accessibilityLabel={`${item.product.name}, ${item.tagline}`} onPress={() => onPress(item)}
    style={[styles.card, { width, height, backgroundColor: tint.body }]}>
    <View style={[styles.band, { backgroundColor: tint.band }]} />
    <AppImage source={{ uri: item.product.imageUrl }} contentFit="contain" style={styles.photo} />
    <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.name}>{item.product.name.toUpperCase()}</Text>
    <View style={styles.tagWrap}>
      <View style={styles.tagShadow} />
      <View style={styles.tag}><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.tagText}>{item.tagline}</Text></View>
    </View>
  </Pressable>;
});

const styles = StyleSheet.create({
  card: { borderRadius: 20, overflow: 'hidden', paddingHorizontal: 12, paddingTop: 14, paddingBottom: 16, justifyContent: 'flex-end' },
  band: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '17%' },
  photo: { position: 'absolute', top: 14, left: 14, right: 14, bottom: '36%' },
  name: { color: '#101C10', fontSize: 22, lineHeight: 25, fontWeight: '900', textAlign: 'center', marginBottom: 12 },
  tagWrap: { alignSelf: 'stretch', marginRight: 4 },
  tagShadow: { position: 'absolute', left: 4, top: 4, right: -4, bottom: -4, borderRadius: 6, backgroundColor: '#101C10' },
  tag: { backgroundColor: '#FFFFFF', borderRadius: 6, borderWidth: 1.5, borderColor: '#101C10', paddingVertical: 9, paddingHorizontal: 10, alignItems: 'center' },
  tagText: { color: '#101C10', fontSize: 12, fontWeight: '700', letterSpacing: 0.4 },
});
