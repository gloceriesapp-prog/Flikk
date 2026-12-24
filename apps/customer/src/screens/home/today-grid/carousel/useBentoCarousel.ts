import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, ScrollView } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { BENTO_ADVANCE_MS } from './carouselLayout';

export function useBentoCarousel(count: number, step: number, autoAdvance = true) {
  const ref = useRef<ScrollView>(null);
  const focused = useIsFocused();
  const [active, setActive] = useState(0);
  const [touching, setTouching] = useState(false);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  // Wait for the accessibility preference before allowing automatic motion.
  const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted) setReduceMotion(value); }).catch(() => {});
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    const app = AppState.addEventListener('change', state => { setForeground(state === 'active'); setTouching(false); });
    return () => { mounted = false; motion.remove(); app.remove(); };
  }, []);
  const goTo = (index: number, animated = true) => {
    const next = Math.max(0, Math.min(count - 1, index));
    setActive(next);
    ref.current?.scrollTo({ x: (count > 1 ? next + 1 : 0) * step, animated: animated && !reduceMotion });
  };
  useEffect(() => {
    if (!autoAdvance || !focused || !foreground || reduceMotion || touching || overlayOpen || count < 2) return;
    const timer = setTimeout(() => {
      const next = (active + 1) % count;
      setActive(next);
      // Continue forwards into the first-card duplicate; settle rebases invisibly.
      ref.current?.scrollTo({ x: (active + 2) * step, animated: true });
    }, BENTO_ADVANCE_MS);
    return () => clearTimeout(timer);
  }, [autoAdvance, active, count, focused, foreground, reduceMotion, touching, overlayOpen, step]);
  const settle = (offset: number) => {
    if (count < 2) return;
    const physical = Math.max(0, Math.min(count + 1, Math.round(offset / step)));
    const logical = (physical - 1 + count) % count;
    if (physical === 0 || physical === count + 1) {
      ref.current?.scrollTo({ x: (logical + 1) * step, animated: false });
    }
    setActive(logical);
  };
  return { ref, active, goTo, setTouching, setOverlayOpen, settle, initialOffset: count > 1 ? step : 0 };
}
