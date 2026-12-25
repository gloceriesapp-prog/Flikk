import Animated, { Extrapolation, interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import type { SlidingCard } from '../../../../../../packages/home-content/slidingBanners.js';
import { SlidingBannerCard } from './SlidingBannerCard';

const SIDE_SCALE = 0.9;

interface Props { card: SlidingCard; index: number; scrollX: SharedValue<number>; width: number; height: number; onPress: () => void }

// Slots touch each other; shrinking the side cards is what makes the gap.
export function CarouselSlot({ card, index, scrollX, width, height, onPress }: Props) {
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(scrollX.value, [(index - 1) * width, index * width, (index + 1) * width], [SIDE_SCALE, 1, SIDE_SCALE], Extrapolation.CLAMP) }],
  }));
  return <Animated.View style={[{ width, height }, style]}>
    <SlidingBannerCard card={card} width={width} height={height} onPress={onPress} />
  </Animated.View>;
}
