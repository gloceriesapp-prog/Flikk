import { useEffect, useMemo, useState } from 'react';
import { AppState, PanResponder, Pressable, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Animated, { cancelAnimation, Easing, FadeInDown, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { IconlyDoubleChevronUp } from '../../components/icons/IconlyDoubleChevronUp';
import { useOrdersStore } from '../../store/useOrdersStore';
import { colors } from '../../theme/tokens';
import { pendingIncomingOrders } from './orderResponseTiming';
import { useIncomingOrderPanel } from './useIncomingOrderPanel';
import { stopOrderAlertSound } from './playOrderAlertSound';

export function IncomingOrderBanner() {
  const orders = useOrdersStore(state => state.orders);
  const acknowledged = useOrdersStore(state => state.acknowledgedOrderIds);
  const setOpen = useIncomingOrderPanel(state => state.setOpen);
  const panelOpen = useIncomingOrderPanel(state => state.open);
  const count = pendingIncomingOrders(orders, acknowledged).length;
  const openPanel = () => { stopOrderAlertSound(); setOpen(true); };
  const gesture = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, state) => state.dy < -12 && Math.abs(state.dy) > Math.abs(state.dx),
    onPanResponderRelease: (_, state) => {
      if (state.dy < -24) { stopOrderAlertSound(); setOpen(true); }
    },
  }), [setOpen]);
  if (!count) return null;
  return (
    <Animated.View entering={FadeInDown.duration(220).reduceMotion(ReduceMotion.System)} {...gesture.panHandlers}>
      <Pressable onPress={openPanel} accessibilityRole="button" accessibilityLabel={`${count} new ${count === 1 ? 'order' : 'orders'}. Open to accept`}
        accessibilityHint="Tap or swipe up to review waiting orders" style={{ backgroundColor: colors.online, paddingTop: 16, paddingBottom: 14, minHeight: 112 }}>
        <View className="items-center gap-1">
          <SwipeUpCue active={!panelOpen} />
          <Text className="text-[17px] font-semibold text-white">{count} {count === 1 ? 'Order' : 'Orders'} alert</Text>
          <Text className="text-[12px] font-medium text-white/90">Swipe up to review</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

// Decorative cue runs on the UI thread only while the banner is visible.
// Keep the readable instruction and double arrow static under Reduce Motion.
function SwipeUpCue({ active }: { active: boolean }) {
  const focused = useIsFocused();
  const reducedMotion = useReducedMotion();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const offset = useSharedValue(0);
  const animate = active && focused && foreground && !reducedMotion;
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    offset.value = 0;
    if (animate) offset.value = withRepeat(withSequence(
      withTiming(-8, { duration: 650, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: 650, easing: Easing.inOut(Easing.quad) }),
      withDelay(600, withTiming(0, { duration: 0 })),
    ), -1);
    return () => cancelAnimation(offset);
  }, [animate, offset]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
  return (
    <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ height: 32 }}>
      <Animated.View style={motion}><IconlyDoubleChevronUp /></Animated.View>
    </View>
  );
}
