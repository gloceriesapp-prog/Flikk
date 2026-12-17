import { Pressable, StyleSheet, View } from 'react-native';
import { AppImage } from '../../../../components/AppImage';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../features/language/translate';
import { CARD_RADIUS } from './carouselLayout';
import type { FreshPromoCard } from './freshPromoCards';

// One carousel card: an admin poster (image only) or a Fresh group card with
// its title, delivery time, Order now and up to three product photos.
export function FreshPromoCardView({ card, width, height, minutes, onOrder }: {
  card: FreshPromoCard; width: number; height: number; minutes: number; onOrder: (card: FreshPromoCard) => void;
}) {
  if (card.kind === 'poster') return <View style={[styles.card, { width, height }]}>
    <AppImage source={{ uri: card.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />
  </View>;
  const photo = Math.round(height * 0.46);
  return <Pressable accessibilityRole="button" accessibilityLabel={`${card.title}. ${translateCopy('Order now')}`} onPress={() => onOrder(card)}
    style={[styles.card, { width, height, backgroundColor: card.background }]}>
    <View style={styles.glow} />
    <View style={styles.copy}>
      <Text numberOfLines={3} style={styles.title}>{card.title}</Text>
      <Text numberOfLines={2} style={styles.subtitle}>{translateCopy('Delivered fresh in')} {minutes} {translateCopy('mins')}</Text>
      <View style={styles.button}><Text style={styles.buttonText}>{translateCopy('Order now')}</Text></View>
    </View>
    {/* Photos stacked bottom-right, the first one largest and in front. */}
    <View style={[styles.photos, { width: photo * 1.7, height: photo * 1.6 }]} pointerEvents="none">
      {card.imageUrls.map((uri, index) => {
        const size = index === 0 ? photo : Math.round(photo * 0.78);
        const position = [{ right: 4, bottom: 0 }, { right: photo * 0.78, bottom: photo * 0.12 }, { right: photo * 0.3, bottom: photo * 0.72 }][index];
        return <AppImage key={uri} source={{ uri }} contentFit="contain" style={{ position: 'absolute', width: size, height: size, zIndex: 3 - index, ...position }} />;
      })}
    </View>
  </Pressable>;
}

const styles = StyleSheet.create({
  card: { borderRadius: CARD_RADIUS, overflow: 'hidden', backgroundColor: '#F1F3F6' },
  glow: { position: 'absolute', right: -40, bottom: -50, width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255,255,255,0.14)' },
  copy: { flex: 1, width: '58%', paddingLeft: 20, paddingTop: 22, paddingBottom: 18, justifyContent: 'space-between' },
  title: { color: '#FFFFFF', fontSize: 22, lineHeight: 26, fontWeight: '800' },
  subtitle: { color: 'rgba(255,255,255,0.9)', fontSize: 13, lineHeight: 17, fontWeight: '500', marginTop: 6 },
  button: { alignSelf: 'flex-start', marginTop: 12, backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 22, paddingVertical: 10 },
  buttonText: { color: '#101C10', fontSize: 14, fontWeight: '700' },
  photos: { position: 'absolute', right: 10, bottom: 12 },
});
