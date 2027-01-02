import { useEffect } from 'react';
import { cancelAnimation, Easing, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

// 0 to 1 over `ms`, again and again, while `moving`.
export function useLoop(moving: boolean, ms: number, reverse = false) {
  const value = useSharedValue(0);
  useEffect(() => {
    if (!moving) return undefined;
    value.set(0);
    value.set(withRepeat(withTiming(1, { duration: ms, easing: reverse ? Easing.inOut(Easing.sin) : Easing.linear }), -1, reverse));
    return () => cancelAnimation(value);
  }, [moving, ms, reverse, value]);
  return value;
}
