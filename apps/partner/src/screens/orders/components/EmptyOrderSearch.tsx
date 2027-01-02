import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { Store01Icon } from '@hugeicons/core-free-icons';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { AppIcon } from '../../../components/AppIcon';
import { onlineStore } from '../../../network/online';
import { colors } from '../../../theme/tokens';
import { emptyOrderState, shouldAnimateOrderSearch } from './emptyOrderState';

interface Props {
  error: string | null;
  hasLoaded: boolean;
  storeReady: boolean;
  acceptingOrders: boolean;
}

export function EmptyOrderSearch(props: Props) {
  const online = useSyncExternalStore(onlineStore.subscribe, onlineStore.getSnapshot);
  const focused = useIsFocused();
  const reducedMotion = useReducedMotion();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const state = emptyOrderState({ ...props, online });
  const animate = shouldAnimateOrderSearch(state.mode === 'waiting', focused, foreground, reducedMotion);
  const progress = useSharedValue(0);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => setForeground(next === 'active'));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    progress.value = 0;
    if (animate) progress.value = withRepeat(withTiming(1, { duration: 2800, easing: Easing.linear }), -1);
    return () => cancelAnimation(progress);
  }, [animate, progress]);

  const pulse = useAnimatedStyle(() => ({
    opacity: animate ? (1 - progress.value) * 0.35 : 0,
    transform: [{ scale: 0.65 + progress.value * 0.5 }],
  }));
  const orbit = useAnimatedStyle(() => ({ transform: [{ rotate: `${progress.value * 360}deg` }] }));
  const waiting = state.mode === 'waiting';

  return (
    <View className="mx-5 items-center rounded-[24px] bg-white px-6 pb-7 pt-5">
      <View style={styles.radar} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
        <View style={[styles.track, styles.outerTrack]} />
        <View style={[styles.track, styles.innerTrack]} />
        <Animated.View style={[styles.pulse, pulse]} />
        {waiting && (
          <Animated.View style={[styles.orbit, orbit]}>
            <View style={styles.signalHalo}><View style={styles.signal} /></View>
          </Animated.View>
        )}
        <View style={styles.store}>
          <AppIcon icon={Store01Icon} size={30} color={waiting ? colors.primary : `${colors.ink}66`} />
        </View>
      </View>
      <View className="mb-3 flex-row items-center gap-1.5 rounded-full px-3 py-1.5" style={{ backgroundColor: waiting ? `${colors.primary}0D` : `${colors.ink}08` }}>
        <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: waiting ? colors.success : `${colors.ink}66` }} />
        <Text className="text-[11px] font-medium" style={{ color: waiting ? colors.primary : `${colors.ink}99` }}>{state.badge}</Text>
      </View>
      <Text accessibilityLiveRegion="polite" className="text-center text-[17px] font-semibold text-ink">{state.title}</Text>
      <Text className="mt-2 max-w-[250px] text-center text-[13px] font-medium leading-[19px] text-ink/60">{state.detail}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  radar: { width: 148, height: 148, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  track: { position: 'absolute', borderWidth: 1, borderColor: `${colors.primary}12`, borderRadius: 80 },
  outerTrack: { width: 136, height: 136 },
  innerTrack: { width: 100, height: 100, backgroundColor: `${colors.primary}05` },
  pulse: { position: 'absolute', width: 136, height: 136, borderRadius: 80, borderWidth: 1, borderColor: colors.primary, backgroundColor: `${colors.primary}0A` },
  orbit: { position: 'absolute', width: 136, height: 136, alignItems: 'center' },
  signalHalo: { width: 18, height: 18, borderRadius: 9, backgroundColor: `${colors.primary}15`, alignItems: 'center', justifyContent: 'center', marginTop: -9 },
  signal: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary },
  store: { width: 64, height: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.mist, borderWidth: 1, borderColor: `${colors.primary}18` },
});
