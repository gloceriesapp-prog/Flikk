import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, View, useWindowDimensions } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Animated, { Extrapolation, interpolate, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useDeliveryEstimateMinutes } from '../../../../api/deliverySettings';
import { AUTO_ADVANCE_MS, CARD_GAP, LOOP_COPIES, SIDE_CARD_SCALE, carouselMetrics, loopIndex } from './carouselLayout';
import { FreshPromoCardView } from './FreshPromoCardView';
import type { FreshPromoCard } from './freshPromoCards';

// Fresh's sliding cards under the header: one centred, neighbours peeking
// smaller at each side, sliding on its own every few seconds and looping.
// Scale runs on the UI thread from the scroll position.
export function FreshPromoCarousel({ cards, onOrder }: { cards: FreshPromoCard[]; onOrder: (card: FreshPromoCard) => void }) {
  const { width } = useWindowDimensions();
  const { cardWidth, cardHeight, interval, sideInset, sidePull } = carouselMetrics(width);
  const minutes = useDeliveryEstimateMinutes();
  const loops = cards.length > 1;
  const slides = useMemo(() => loops ? Array.from({ length: LOOP_COPIES }, (_, copy) => cards.map(card => ({ card, key: `${copy}-${card.key}` }))).flat()
    : cards.map(card => ({ card, key: card.key })), [cards, loops]);
  const start = loops ? cards.length : 0;
  const listRef = useAnimatedRef<Animated.ScrollView>();
  const scrollX = useSharedValue(start * interval);
  const index = useRef(start);
  const [dragging, setDragging] = useState(false);
  const focused = useIsFocused();
  const onScroll = useAnimatedScrollHandler(event => { scrollX.value = event.contentOffset.x; });

  // Land on the middle copy without animation once a slide settles elsewhere.
  const settle = useCallback((x: number) => {
    const landed = Math.round(x / interval);
    const middle = loops ? loopIndex(landed, cards.length) : landed;
    index.current = middle;
    if (middle !== landed) listRef.current?.scrollTo({ x: middle * interval, animated: false });
  }, [interval, loops, cards.length, listRef]);
  useEffect(() => {
    if (!loops || dragging || !focused) return;
    const timer = setInterval(() => {
      if (AppState.currentState !== 'active') return;
      const next = index.current + 1;
      listRef.current?.scrollTo({ x: next * interval, animated: true });
      // A programmatic slide fires no momentum end; settle after it lands.
      settleTimer = setTimeout(() => settle(next * interval), 500);
    }, AUTO_ADVANCE_MS);
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    return () => { clearInterval(timer); clearTimeout(settleTimer); };
  }, [loops, dragging, focused, interval, listRef, settle]);

  if (!cards.length) return null;
  return <View testID="fresh-promo-carousel" style={{ paddingTop: 8, paddingBottom: 8 }}>
    <Animated.ScrollView ref={listRef} horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast"
      snapToInterval={interval} disableIntervalMomentum contentOffset={{ x: start * interval, y: 0 }}
      contentContainerStyle={{ paddingHorizontal: sideInset, gap: CARD_GAP }} onScroll={onScroll} scrollEventThrottle={16}
      onScrollBeginDrag={() => setDragging(true)} onScrollEndDrag={() => setDragging(false)}
      onMomentumScrollEnd={event => settle(event.nativeEvent.contentOffset.x)}>
      {slides.map((slide, position) => <ScaledSlide key={slide.key} position={position} interval={interval} pull={sidePull} scrollX={scrollX}>
        <FreshPromoCardView card={slide.card} width={cardWidth} height={cardHeight} minutes={minutes} onOrder={onOrder} />
      </ScaledSlide>)}
    </Animated.ScrollView>
  </View>;
}

function ScaledSlide({ position, interval, pull, scrollX, children }: { position: number; interval: number; pull: number; scrollX: SharedValue<number>; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const range = [(position - 1) * interval, position * interval, (position + 1) * interval];
    return { transform: [
      // A card right of centre moves left (and vice versa) so the gap stays even.
      { translateX: interpolate(scrollX.value, range, [-pull, 0, pull], Extrapolation.CLAMP) },
      { scale: interpolate(scrollX.value, range, [SIDE_CARD_SCALE, 1, SIDE_CARD_SCALE], Extrapolation.CLAMP) },
    ] };
  });
  return <Animated.View style={style}>{children}</Animated.View>;
}
