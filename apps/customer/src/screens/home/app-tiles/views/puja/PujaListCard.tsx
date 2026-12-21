import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { APP_FONT } from '../../../../../theme/fonts';
import { BentoProductRow } from '../../../today-grid/carousel/BentoProductRow';
import type { PujaCard } from './pujaCards';

const noop = () => {};

// A product-list card: title top-left in the card's ink, up to four rows
// (photo, name, ADD, price) and a darker footer strip with the item count.
export const PujaListCard = memo(function PujaListCard({ card, width, height }: { card: Extract<PujaCard, { kind: 'list' }>; width: number; height: number }) {
  return <LinearGradient colors={card.palette.card} style={[styles.card, { width, height }]}>
    <View style={styles.head}>
      <Text numberOfLines={2} style={[styles.title, { color: card.palette.ink }]}>{translateCopy(card.title)}</Text>
      <Text numberOfLines={1} style={[styles.tag, { color: card.palette.ink }]}>{translateCopy(card.tag)}</Text>
    </View>
    <View style={styles.rows}>
      {card.products.map(product => <BentoProductRow key={product.id} product={product} appearance="list" onOverlayChange={noop} />)}
    </View>
    <View style={[styles.band, { backgroundColor: card.palette.band }]}>
      <Text style={styles.bandText}>{card.products.length === 1 ? translateCopy('1 item nearby') : `${card.products.length} ${translateCopy('items nearby')}`}</Text>
    </View>
  </LinearGradient>;
});

const styles = StyleSheet.create({
  card: { borderRadius: 22, borderCurve: 'continuous', overflow: 'hidden', paddingTop: 14, paddingHorizontal: 12 },
  head: { minHeight: 52, gap: 2 },
  title: { fontFamily: APP_FONT.extrabold, fontSize: 21, lineHeight: 23, letterSpacing: -0.3 },
  tag: { fontFamily: APP_FONT.semibold, fontSize: 11.5, opacity: 0.8 },
  rows: { flex: 1, gap: 6, marginTop: 6 },
  band: { marginHorizontal: -12, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  bandText: { fontFamily: APP_FONT.bold, fontSize: 14, color: '#1A1D1B' },
});
