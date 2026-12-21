import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, useWindowDimensions } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Animated, { Extrapolation, interpolate, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { AUTO_ADVANCE_MS, CARD_GAP, LOOP_COPIES, PROMO_SHAPE, carouselMetrics, loopIndex, type CarouselShape } from './carouselLayout';

// The sliding row behind every card carousel: one card centred, neighbours
// peeking in smaller with an even gap, snapping one card at a time, sliding
// on its own every few seconds and looping both ways. Scale runs on the UI
// thread from the scroll position. Cards are drawn by renderCard.
export function LoopCarousel<T extends { key: string }>({ items, renderCard, shape = PROMO_SHAPE, onActiveChange, minCardHeight = 0 }: {
  items: T[]; renderCard: (item: T, size: { width: number; height: number }) => ReactNode; shape?: CarouselShape;
  // The real index (0..items.length-1) of the centred card, after each slide.
  onActiveChange?: (index: number) => void; minCardHeight?: number;
}) {
  const { width } = useWindowDimensions();
  const { cardWidth, cardHeight, interval, sideInset, sidePull } = carouselMetrics(width, shape);
  const loops = items.length > 1;
  const slides = useMemo(() => loops ? Array.from({ length: LOOP_COPIES }, (_, copy) => items.map(item => ({ item, key: `${copy}-${item.key}` }))).flat()
    : items.map(item => ({ item, key: item.key })), [items, loops]);
  const start = loops ? items.length : 0;
  const listRef = useAnimatedRef<Animated.ScrollView>();
  const scrollX = useSharedValue(start * interval);
  const index = useRef(start);
  const [dragging, setDragging] = useState(false);
  const focused = useIsFocused();
  const onScroll = useAnimatedScrollHandler(event => { scrollX.value = event.contentOffset.x; });

  // Land on the middle copy without animation once a slide settles elsewhere.
  const settle = useCallback((x: number) => {
    const landed = Math.round(x / interval);
    const middle = loops ? loopIndex(landed, items.length) : landed;
    index.current = middle;
    if (middle !== landed) listRef.current?.scrollTo({ x: middle * interval, animated: false });
    onActiveChange?.(items.length ? ((middle % items.length) + items.length) % items.length : 0);
  }, [interval, loops, items.length, listRef, onActiveChange]);
  useEffect(() => {
    if (!loops || dragging || !focused) return;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    const timer = setInterval(() => {
      if (AppState.currentState !== 'active') return;
      const next = index.current + 1;
      listRef.current?.scrollTo({ x: next * interval, animated: true });
      // A programmatic slide fires no momentum end; settle after it lands.
      settleTimer = setTimeout(() => settle(next * interval), 500);
    }, AUTO_ADVANCE_MS);
    return () => { clearInterval(timer); clearTimeout(settleTimer); };
  }, [loops, dragging, focused, interval, listRef, settle]);

  if (!items.length) return null;
  return <Animated.ScrollView ref={listRef} horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast"
    snapToInterval={interval} disableIntervalMomentum contentOffset={{ x: start * interval, y: 0 }}
    contentContainerStyle={{ paddingHorizontal: sideInset, gap: CARD_GAP, alignItems: 'center' }} onScroll={onScroll} scrollEventThrottle={16}
    onScrollBeginDrag={() => setDragging(true)} onScrollEndDrag={() => setDragging(false)}
    onMomentumScrollEnd={event => settle(event.nativeEvent.contentOffset.x)}>
    {slides.map((slide, position) => <ScaledSlide key={slide.key} position={position} interval={interval} pull={sidePull} scale={shape.sideScale} scrollX={scrollX}>
      {renderCard(slide.item, { width: cardWidth, height: Math.max(cardHeight, minCardHeight) })}
    </ScaledSlide>)}
  </Animated.ScrollView>;
}

function ScaledSlide({ position, interval, pull, scale, scrollX, children }: { position: number; interval: number; pull: number; scale: number; scrollX: SharedValue<number>; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const range = [(position - 1) * interval, position * interval, (position + 1) * interval];
    return { transform: [
      // A card right of centre moves left (and vice versa) so the gap stays even.
      { translateX: interpolate(scrollX.value, range, [-pull, 0, pull], Extrapolation.CLAMP) },
      { scale: interpolate(scrollX.value, range, [scale, 1, scale], Extrapolation.CLAMP) },
    ] };
  });
  return <Animated.View style={style}>{children}</Animated.View>;
}
