import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FlatList } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useAnimatedScrollHandler, useReducedMotion, useSharedValue } from 'react-native-reanimated';

// The cards repeat this many times and we start in the middle, so neither end is
// reached by hand or by the timer. Only the few on screen are ever rendered.
const COPIES = 200;

export function useLoopingCarousel(count: number, width: number, seconds: number) {
  const total = count > 1 ? count * COPIES : count;
  const start = count > 1 ? count * (COPIES / 2) : 0;
  const slots = useMemo(() => Array.from({ length: total }, (_, i) => i), [total]);
  const ref = useRef<FlatList<number>>(null);
  const scrollX = useSharedValue(start * width);
  const [held, setHeld] = useState(false);
  const focused = useIsFocused();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    scrollX.set(start * width);
  }, [start, width, scrollX]);

  useEffect(() => {
    if (count < 2 || !seconds || held || !focused || reduceMotion) return undefined;
    const timer = setInterval(() => {
      const next = Math.round(scrollX.get() / width) + 1;
      ref.current?.scrollToOffset({ offset: next * width, animated: true });
    }, seconds * 1000);
    return () => clearInterval(timer);
  }, [count, seconds, held, focused, reduceMotion, width, scrollX]);

  // Runs on the UI thread, so the cards resize smoothly while JS is busy.
  const onScroll = useAnimatedScrollHandler((event) => { scrollX.set(event.contentOffset.x); });
  // A finger on the row stops the timer; letting go starts a fresh wait.
  const hold = useCallback(() => setHeld(true), []);
  const release = useCallback(() => setHeld(false), []);

  return { ref, slots, start, scrollX, onScroll, hold, release };
}
