import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

export const SEND_BACKGROUND_COLORS = ['#FFF1DF', '#FFBB79', '#EF772E', '#FFBB79', '#FFFFFF'] as const;
export const SEND_BACKGROUND_STOPS = [0, 0.38, 0.62, 0.77, 1] as const;

// Header and feed live in separate native layers. They draw slices of the
// same measured gradient, rather than restarting it behind each section.
export const useSendBackgroundLayout = create<{ bodyHeight: number; setBodyHeight: (height: number) => void }>(set => ({
  bodyHeight: 420,
  setBodyHeight: height => {
    if (!Number.isFinite(height) || height <= 0) return;
    const bodyHeight = Math.ceil(height);
    set(previous => previous.bodyHeight === bodyHeight ? previous : { bodyHeight });
  },
}));

export function SendBackground({ offset, headerHeight }: { offset: number; headerHeight: number }) {
  const { top } = useSafeAreaInsets();
  const bodyHeight = useSendBackgroundLayout(state => state.bodyHeight);
  const height = Math.max(1, top + headerHeight + bodyHeight);
  return <View pointerEvents="none" accessible={false} style={[StyleSheet.absoluteFill, styles.clip]}>
    <LinearGradient testID="send-continuous-background" colors={SEND_BACKGROUND_COLORS} locations={SEND_BACKGROUND_STOPS}
      start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}
      style={{ position: 'absolute', left: 0, right: 0, top: -offset, height }} />
  </View>;
}
const styles = StyleSheet.create({ clip: { overflow: 'hidden' } });
