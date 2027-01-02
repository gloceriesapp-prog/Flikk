import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { campaignLayerOpacity, useCampaignTintStore } from './campaignTintStore';

interface LayerProps { index: number; colour: string; count: number; position: { value: number }; width: number }

function Layer({ index, colour, count, position, width }: LayerProps) {
  const style = useAnimatedStyle(() => ({ opacity: campaignLayerOpacity(index, position.value / width, count) }));
  return <Animated.View testID={`campaign-tint-${index}`} style={[StyleSheet.absoluteFill, { backgroundColor: colour }, style]} />;
}

// Drawn last inside every header background (status strip, delivery header,
// search and category row), so they all change colour together.
export function CampaignTint() {
  const row = useCampaignTintStore((state) => state.row);
  const active = useCampaignTintStore((state) => state.active);
  if (!active || !row) return null;
  return <View testID="campaign-tint" pointerEvents="none" style={StyleSheet.absoluteFill}>
    {row.colours.map((colour, index) => <Layer key={`${index}:${colour}`} index={index} colour={colour} count={row.colours.length} position={row.position} width={row.width} />)}
  </View>;
}
