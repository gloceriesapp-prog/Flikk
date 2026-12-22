import { LocalizedText as Text } from "../../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, View } from 'react-native';
import { AppImage } from '../../../../components/AppImage';
import type { GridCard, ProductPeek } from '../api';
import { CARD_BG, CARD_SHADOW, CARD_TITLE, RADIUS, TAG_LEAD_BG, TAG_VALUE_BG, TAG_VALUE_TEXT, titleMetrics, twoLineTitle } from '../layout';
import { CardTag } from './CardTag';

export const ROTATE_MS = 3000;
const SLIDE_MS = 450;
const rupees = (value: number) => `₹${Number.isInteger(value) ? value.toLocaleString('en-IN') : value.toFixed(2)}`;
type Slide = { key: string; name: string; price: number | null; mrp: number | null; imageUrl: string | null };

// Tall deal card (two rows): curved tag cap, title, then its products (up to 4) sliding right
// to left every 3 s: MRP struck on the dark chip (only when real), store
// price on the lime chip, name, photo at the foot.
export function TodayHero({ hero, width, height, onPress }: { hero: GridCard; width: number; height: number; onPress: () => void }) {
  useLanguageRender();
  const slides = heroSlides(hero);
  // The first slide is repeated at the end so the last one slides on to it.
  const track = slides.length > 1 ? [...slides, { ...slides[0]!, key: `${slides[0]!.key}-loop` }] : slides;
  const x = useSlide(slides.length, width);
  const first = slides[0];
  const title = titleMetrics(width);
  return (
    // Shadow on a wrapper: the card itself clips its photos (and iOS would clip the shadow).
    <View style={{ width, height, borderRadius: RADIUS, backgroundColor: CARD_BG, ...CARD_SHADOW }}>
      <Pressable onPress={onPress} accessibilityRole="button" testID="today-hero"
        accessibilityLabel={translateUI("ui.c73dad81c257495e", {value1: hero.title, value2: hero.tag, value3: first?.price != null ? `. ${first.name ? `${first.name}, ` : ''}${rupees(first.price)}` : ''}, "{value1}, {value2}{value3}")}
        className="items-center overflow-hidden active:opacity-90"
        style={{ width, height, borderRadius: RADIUS, backgroundColor: CARD_BG }}>
        <CardTag label={hero.tag} hero width={width} />
        {/* Same title size and two-line box as the other cards. */}
        <Text numberOfLines={2} className="mt-2 px-2 text-center font-bold tracking-[-0.2px]"
          style={{ fontSize: title.size, lineHeight: title.line, height: title.height, color: CARD_TITLE }}>{twoLineTitle(hero.title)}</Text>
        <View className="w-full flex-1 overflow-hidden">
          <Animated.View className="h-full flex-row" style={{ width: width * track.length, transform: [{ translateX: x }] }} testID="today-hero-track">
            {track.map((slide) => <HeroSlide key={slide.key} slide={slide} width={width} />)}
          </Animated.View>
        </View>
      </Pressable>
    </View>
  );
}

function HeroSlide({ slide, width }: { slide: Slide; width: number }) {
  useLanguageRender();
  const mrp = slide.price != null && slide.mrp != null && slide.mrp > slide.price ? slide.mrp : null;
  return (
    <View className="h-full items-center" style={{ width }}>
      {slide.price != null && <View className="mt-2.5 items-center">
        {mrp != null ? (
          <View className="rounded-t-lg px-2 py-0.5" style={{ backgroundColor: TAG_LEAD_BG }}>
            <Text className="text-[12px] font-semibold text-white/75 line-through">{rupees(mrp)}</Text>
          </View>
        ) : null}
        <View className="rounded-xl px-3 py-0.5" style={{ backgroundColor: TAG_VALUE_BG }}>
          <Text className="text-[20px] font-bold tracking-[-0.4px]" style={{ color: TAG_VALUE_TEXT }}>{rupees(slide.price)}</Text>
        </View>
        {slide.name ? <Text numberOfLines={2} className="mt-1 px-1.5 text-center text-[13px] font-semibold leading-[16px]" style={{ color: CARD_TITLE }}>{slide.name}</Text> : null}
      </View>}
      {/* Photo fills everything below, flush with the card's bottom edge. */}
      <View className="w-full flex-1 justify-end pt-2">
        {slide.imageUrl && <AppImage source={{ uri: slide.imageUrl }} resizeMode="contain" contentPosition="bottom center" accessible={false} testID="today-photo" style={{ width: '100%', height: '100%' }} />}
      </View>
    </View>
  );
}

// Older servers may still send automatic product images: ignore those until
// they support the explicit custom-artwork field. No unrelated-photo fallback.
function heroSlides(hero: GridCard): Slide[] {
  if (hero.imageUrl) return [{ key: hero.id, name: '', price: hero.price?.amount ?? null, mrp: hero.price?.mrp ?? null, imageUrl: hero.imageUrl }];
  const products: ProductPeek[] = hero.imageUrl === null ? hero.products ?? [] : [];
  if (products.length) return products.map((p) => ({ key: p.id, name: p.name, price: p.price, mrp: p.mrp, imageUrl: p.imageUrl }));
  return hero.price ? [{ key: hero.id, name: '', price: hero.price.amount, mrp: hero.price.mrp, imageUrl: null }] : [];
}

// Track offset: every ROTATE_MS slide one card width left (next comes in from
// the right). After the loop copy, jump back to the start unseen. Still when
// there is one slide or the phone asks for reduced motion.
function useSlide(count: number, width: number) {
  const [x] = useState(() => new Animated.Value(0));
  const [still, setStill] = useState(false);
  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled?.().then((on) => { if (live) setStill(!!on); }, () => {});
    return () => { live = false; };
  }, []);
  useEffect(() => {
    x.setValue(0);
    if (count < 2 || still) return;
    let at = 0;
    const timer = setInterval(() => {
      at += 1;
      Animated.timing(x, { toValue: -at * width, duration: SLIDE_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
        if (finished && at >= count) { at = 0; x.setValue(0); }
      });
    }, ROTATE_MS);
    return () => clearInterval(timer);
  }, [count, width, still, x]);
  return x;
}
