import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';
import type { SlidingCard } from '../../../../../../packages/home-content/slidingBanners.js';
import { AppImage as Image } from '../../../components/AppImage';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';

export function SlidingBannerCard({ card, width, height, onPress }: { card: SlidingCard; width: number; height: number; onPress: () => void }) {
  const cover = card.imageFit === 'cover';
  return <Pressable testID="sliding-banner-card" accessibilityRole="button" accessibilityLabel={card.title || card.buttonLabel} onPress={onPress} style={[styles.card, { width, height }]}>
    {/* Keyed by colour: Android can keep a gradient's old colours otherwise. */}
    <LinearGradient key={card.bgFrom + card.bgTo} colors={[card.bgFrom, card.bgTo]} style={StyleSheet.absoluteFill} />
    {card.imageUrl ? <Image source={{ uri: card.imageUrl }} style={cover ? StyleSheet.absoluteFill : styles.corner}
      contentFit={cover ? 'cover' : 'contain'} contentPosition={cover ? 'center' : 'bottom right'} accessible={false} /> : null}
    <View style={styles.words}>
      {card.title ? <Text numberOfLines={2} maxFontSizeMultiplier={1.15} style={styles.title}>{translateCopy(card.title)}</Text> : null}
      {card.subtitle ? <Text numberOfLines={2} maxFontSizeMultiplier={1.15} style={styles.subtitle}>{translateCopy(card.subtitle)}</Text> : null}
    </View>
    {card.buttonLabel ? <View style={styles.button}><Text numberOfLines={1} maxFontSizeMultiplier={1.15} style={styles.buttonText}>{translateCopy(card.buttonLabel)}</Text></View> : null}
  </Pressable>;
}

const styles = StyleSheet.create({
  card: { borderRadius: 11, overflow: 'hidden' },
  corner: { position: 'absolute', right: 0, bottom: 0, width: '62%', height: '64%' },
  words: { paddingTop: 14, paddingHorizontal: 13, gap: 5 },
  title: { fontFamily: APP_FONT.extrabold, fontSize: 15.5, lineHeight: 17.5, color: '#FFFFFF' },
  subtitle: { fontFamily: APP_FONT.medium, fontSize: 11, lineHeight: 13, color: 'rgba(255,255,255,0.88)', maxWidth: '78%' },
  button: { position: 'absolute', left: 13, bottom: 13, height: 23, minWidth: 63, maxWidth: 130, borderRadius: 6, paddingHorizontal: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  buttonText: { fontFamily: APP_FONT.bold, fontSize: 10.5, lineHeight: 14, color: '#101C10' },
});
