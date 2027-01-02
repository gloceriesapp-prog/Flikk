import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';
import type { SlidingCard } from '../../../../../../packages/home-content/slidingBanners.js';
import { AppIcon } from '../../../components/AppIcon';
import { AppImage as Image } from '../../../components/AppImage';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';

const INSET = 12, GAP = 11;

// About 90 × 115 on a 360 wide phone: three cards and half of the fourth, so it
// is plain that the row scrolls.
export function tallCardSize(screenWidth: number) {
  const width = Math.round(Math.min(screenWidth, 520) * 0.25);
  return { width, height: Math.round(width * 1.28), inset: INSET, gap: GAP };
}

// Framed cards are a little larger: three and a half across a 360 wide phone.
export function framedCardSize(screenWidth: number) {
  const width = Math.round(Math.min(screenWidth, 520) * 0.275);
  return { width, height: Math.round(width * 1.27), inset: 13, gap: 9 };
}

// An upright card: background, title and arrow on top, products along the bottom.
type Art = Pick<SlidingCard, 'title' | 'titleColor' | 'imageUrl' | 'bgImageUrl' | 'bgFrom' | 'bgTo'>;

export function TallCard({ card, width, height, onPress, testID = 'tall-card', frame }: { card: Art; width: number; height: number; onPress: () => void; testID?: string; frame?: readonly [string, string] }) {
  // A style function on Pressable is dropped by NativeWind, so the size is fixed
  // here and the press effect lives on the face inside.
  const picture = card.imageUrl ? <Image source={{ uri: card.imageUrl }} style={styles.picture} contentFit="contain" contentPosition="bottom" hintWidthDp={width} accessible={false} /> : null;
  // Colour ring, white gap, then the card. It does not move when pressed.
  if (frame) return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={card.title} onPress={onPress} style={{ width, height }}>
    <LinearGradient testID="card-frame" key={frame[0] + frame[1]} colors={[frame[0], frame[1]]} style={styles.ring}>
      <View style={styles.gap}>
        <View style={styles.inner}>
          <LinearGradient key={card.bgFrom + card.bgTo} colors={[card.bgFrom, card.bgTo]} style={StyleSheet.absoluteFill} />
          {card.bgImageUrl ? <Image source={{ uri: card.bgImageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" hintWidthDp={width} accessible={false} /> : null}
          {card.title ? <Text numberOfLines={2} maxFontSizeMultiplier={1.15} style={[styles.framedTitle, card.titleColor ? { color: card.titleColor } : null]}>{translateCopy(card.title)}</Text> : null}
          {picture}
        </View>
      </View>
    </LinearGradient>
  </Pressable>;

  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={card.title} onPress={onPress} style={{ width, height }}>
    {({ pressed }) => <View style={[styles.card, pressed && styles.pressed]}>
    {/* Keyed by colour: Android can keep a gradient's old colours otherwise. */}
    <LinearGradient key={card.bgFrom + card.bgTo} colors={[card.bgFrom, card.bgTo]} style={StyleSheet.absoluteFill} />
    {card.bgImageUrl ? <Image source={{ uri: card.bgImageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" hintWidthDp={width} accessible={false} /> : null}
    <View style={styles.words}>
      {card.title ? <>
        <Text numberOfLines={2} maxFontSizeMultiplier={1.15} style={[styles.title, card.titleColor ? { color: card.titleColor } : null]}>{translateCopy(card.title)}</Text>
        <View style={styles.arrow}><AppIcon icon={ArrowRight01Icon} size={10} color={card.titleColor || '#FFFFFF'} strokeWidth={2.6} /></View>
      </> : null}
    </View>
    {picture}
    </View>}
  </Pressable>;
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: 14, overflow: 'hidden' },
  ring: { flex: 1, borderRadius: 20, padding: 2 },
  gap: { flex: 1, borderRadius: 18, padding: 3, backgroundColor: '#FFFFFF' },
  inner: { flex: 1, borderRadius: 15, overflow: 'hidden' },
  framedTitle: { paddingTop: 10, paddingHorizontal: 6, textAlign: 'center', fontFamily: APP_FONT.bold, fontSize: 12.5, lineHeight: 15, color: '#FFFFFF' },
  pressed: { transform: [{ scale: 0.96 }] },
  words: { paddingTop: 10, paddingHorizontal: 9, gap: 5, alignItems: 'flex-start' },
  title: { fontFamily: APP_FONT.semibold, fontSize: 11.5, lineHeight: 13.5, color: '#FFFFFF' },
  arrow: { width: 19, height: 12, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.3)' },
  picture: { flex: 1, minHeight: 0, marginTop: 3, marginHorizontal: 4, marginBottom: 3, borderRadius: 10 },
});
