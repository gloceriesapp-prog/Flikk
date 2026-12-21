import { Pressable, StyleSheet, View } from 'react-native';
import { AppImage } from '../../../components/AppImage';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import { CARD_RADIUS } from './carouselLayout';
import type { PromoCard } from './promoCards';

// One carousel card: an admin poster (image only) or a group card with
// its title, delivery time, Order now and up to three product photos.
export function PromoCardView({ card, width, height, minutes, onOrder }: {
  card: PromoCard; width: number; height: number; minutes: number; onOrder: (card: PromoCard) => void;
}) {
  if (card.kind === 'poster') return <View style={[styles.card, { width, height }]}>
    <AppImage source={{ uri: card.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />
  </View>;
  const artWidth = Math.round(width * 0.34);
  const photo = Math.round(artWidth * 0.85);
  return <Pressable accessibilityRole="button" accessibilityLabel={`${card.title}. ${translateCopy('Order now')}`} onPress={() => onOrder(card)}
    style={[styles.card, { width, height, backgroundColor: card.background }]}>
    <View style={styles.glow} />
    <View style={styles.copy}>
      <Text numberOfLines={3} style={styles.title}>{card.title}</Text>
      <Text numberOfLines={2} style={styles.subtitle}>{translateCopy('Delivered fresh in')} {minutes} {translateCopy('mins')}</Text>
      <View style={styles.button}><Text style={styles.buttonText}>{translateCopy('Order now')}</Text></View>
    </View>
    {/* Photos stacked bottom-right, the first one largest and in front. */}
    <View style={[styles.photos, { width: artWidth, height: photo * 1.7 }]} pointerEvents="none">
      {card.imageUrls.map((uri, index) => {
        const size = index === 0 ? photo : Math.round(photo * 0.78);
        const position = [{ right: 0, bottom: 0 }, { right: artWidth - size, bottom: photo * 0.38 }, { right: 0, bottom: photo * 0.9 }][index];
        return <AppImage key={uri} source={{ uri }} contentFit="contain" style={{ position: 'absolute', width: size, height: size, zIndex: 3 - index, ...position }} />;
      })}
    </View>
  </Pressable>;
}

const styles = StyleSheet.create({
  card: { borderRadius: CARD_RADIUS, overflow: 'hidden', backgroundColor: '#F1F3F6' },
  glow: { position: 'absolute', right: -40, bottom: -50, width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255,255,255,0.14)' },
  copy: { flex: 1, width: '60%', paddingLeft: 14, paddingTop: 14, paddingBottom: 14, justifyContent: 'space-between' },
  title: { color: '#FFFFFF', fontSize: 20, lineHeight: 24, fontFamily: APP_FONT.extrabold },
  subtitle: { color: 'rgba(255,255,255,0.9)', fontSize: 12, lineHeight: 16, fontFamily: APP_FONT.medium, marginTop: 6 },
  button: { alignSelf: 'flex-start', marginTop: 8, backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9 },
  buttonText: { color: '#101C10', fontSize: 13, lineHeight: 18, fontFamily: APP_FONT.bold },
  photos: { position: 'absolute', right: 10, bottom: 12 },
});
