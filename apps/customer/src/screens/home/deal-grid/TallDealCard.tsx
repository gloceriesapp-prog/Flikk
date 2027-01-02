import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { AppImage as Image } from '../../../components/AppImage';
import { ProductDetailSheet } from '../../../components/ProductDetailSheet/ProductDetailSheet';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import type { Product } from '../products/types';
import { CardShine } from './CardShine';
import { useTicker } from './useTicker';

const CHANGE_MS = 2000;
const SLIDE_MS = 400;
const amount = (value: number) => (Number.isInteger(value) ? value.toLocaleString('en-IN') : value.toFixed(2));

// One product at its place in the sequence: the words fade, the picture slides.
function Layer({ step, position, width, slide, children }: { step: number; position: SharedValue<number>; width: number; slide?: boolean; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const away = step - position.value;
    return slide ? { transform: [{ translateX: away * width }] } : { opacity: Math.max(0, 1 - Math.abs(away)) };
  });
  return <Animated.View style={[StyleSheet.absoluteFill, styles.center, style]}>{children}</Animated.View>;
}

interface Props { title: string; products: Product[]; width: number; height: number; cardColor: string; textColor: string }

export function TallDealCard({ title, products, width, height, cardColor, textColor }: Props) {
  const count = products.length;
  const step = useTicker(count, CHANGE_MS);
  const position = useSharedValue(step);
  useEffect(() => { position.set(withTiming(step, { duration: SLIDE_MS })); }, [step, position]);
  const [open, setOpen] = useState<Product | null>(null);
  const current = count ? products[step % count]! : null;
  // The one leaving and the one arriving.
  const steps = count ? (step > 0 && count > 1 ? [step - 1, step] : [step]) : [];

  return (
    <Pressable testID="deal-tall-card" accessibilityRole="button" accessibilityLabel={current?.name ?? translateCopy(title)}
      disabled={!current} onPress={() => setOpen(current)} style={[styles.card, { width, height, backgroundColor: cardColor }]}>
      <CardShine colour={cardColor} />
      <Text numberOfLines={3} maxFontSizeMultiplier={1.1} style={[styles.title, { color: textColor }]}>{translateCopy(title)}</Text>
      <View style={styles.words}>
        {steps.map(at => {
          const product = products[at % count]!;
          const was = product.originalPrice != null && product.originalPrice > product.price ? product.originalPrice : null;
          return (
            <Layer key={at} step={at} position={position} width={width}>
              {was ? <View style={styles.was}><Text maxFontSizeMultiplier={1.1} style={styles.wasText}>₹{amount(was)}</Text></View> : null}
              <View style={styles.price}><Text maxFontSizeMultiplier={1.1} style={styles.priceText}>₹{amount(product.price)}</Text></View>
              <Text numberOfLines={2} maxFontSizeMultiplier={1.1} style={[styles.name, { color: textColor }]}>{product.name}</Text>
            </Layer>
          );
        })}
      </View>
      <View style={styles.pictures}>
        {steps.map(at => (
          <Layer key={at} step={at} position={position} width={width} slide>
            <Image source={{ uri: products[at % count]!.imageUrl }} contentFit="contain" style={styles.picture} accessible={false} />
          </Layer>
        ))}
      </View>
      {open ? <ProductDetailSheet product={open} visible onClose={() => setOpen(null)} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', overflow: 'hidden', paddingTop: 12 },
  center: { alignItems: 'center' },
  title: { fontFamily: APP_FONT.extrabold, fontSize: 14, lineHeight: 16, textAlign: 'center', textTransform: 'uppercase', paddingHorizontal: 6 },
  words: { height: 92, marginTop: 8 },
  was: { backgroundColor: 'rgba(0,0,0,0.5)', borderTopLeftRadius: 8, borderTopRightRadius: 8, paddingHorizontal: 8, paddingVertical: 1 },
  wasText: { fontFamily: APP_FONT.semibold, fontSize: 11, color: '#FFFFFF', textDecorationLine: 'line-through' },
  price: { backgroundColor: '#FFF6DA', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 2 },
  priceText: { fontFamily: APP_FONT.extrabold, fontSize: 16, color: '#101C10' },
  name: { fontFamily: APP_FONT.bold, fontSize: 12, lineHeight: 14, textAlign: 'center', marginTop: 6, paddingHorizontal: 4 },
  pictures: { flex: 1, marginTop: 4 },
  picture: { width: '84%', height: '100%' },
});
