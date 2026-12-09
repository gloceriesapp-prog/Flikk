import { useEffect, useState, type ComponentType } from 'react';
import { AppState, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Animated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useReducedMotion,
  useSharedValue, withRepeat, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { IconlyDeliveryBox } from '../icons/IconlyDeliveryBox';
import { IconlyDiscountTag } from '../icons/IconlyDiscountTag';
import { IconlyStar } from '../icons/IconlyStar';
import { IconlyShoppingCart } from '../icons/IconlyShoppingCart';

const ICONS = [IconlyDeliveryBox, IconlyDiscountTag, IconlyStar, IconlyShoppingCart];
const INK = '#111413';
export const LOADER_BACKGROUND = '#F3F4F6';

function FloatingIcon({ Icon, index, progress, moving }: {
  Icon: ComponentType<{ size?: number; color?: string }>;
  index: number;
  progress: SharedValue<number>;
  moving: boolean;
}) {
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateY: moving
      ? -8 * (0.5 - 0.5 * Math.cos(progress.value * Math.PI * 2 - index * Math.PI / 3))
      : 0 }],
  }));
  return <Animated.View testID={`loading-icon-${index}`} style={[styles.icon, motion]}>
    <Icon size={34} color={INK} />
  </Animated.View>;
}

/** Local SVGs and one UI-thread clock: no image fetches, JS frame timers or
 * artificial loading delay. Only mount while content/account data is absent.
 */
export function IconBounceLoader({
  label = 'Loading', fullScreen = false, active = true, style, testID = 'icon-bounce-loader',
}: { label?: string; fullScreen?: boolean; active?: boolean; style?: StyleProp<ViewStyle>; testID?: string }) {
  const reduceMotion = useReducedMotion();
  const [foreground, setForeground] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  const progress = useSharedValue(0);
  const moving = active && foreground && !reduceMotion;

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (moving) {
      progress.value = withRepeat(
        withTiming(1, { duration: 1400, easing: Easing.linear, reduceMotion: ReduceMotion.System }),
        -1, false, undefined, ReduceMotion.System,
      );
    } else {
      cancelAnimation(progress);
      progress.value = 0;
    }
    return () => cancelAnimation(progress);
  }, [moving, progress]);

  return <View testID={testID} accessible accessibilityRole="progressbar"
    accessibilityLabel={label} accessibilityState={{ busy: true }}
    style={[styles.container, fullScreen && styles.screen, style]}>
    {fullScreen && <StatusBar style="dark" />}
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {ICONS.map((Icon, index) => <FloatingIcon key={index} Icon={Icon} index={index} progress={progress} moving={moving} />)}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  container: { width: '100%', minHeight: 160, alignItems: 'center', justifyContent: 'center' },
  screen: { flex: 1, backgroundColor: LOADER_BACKGROUND },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingTop: 8 },
  icon: { width: 42, height: 48, alignItems: 'center', justifyContent: 'center' },
});
