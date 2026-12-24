import { useState } from 'react';
import { requireOptionalNativeModule } from 'expo';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

// Older installed binaries remain usable until rebuilt with expo-video.
// Do not evaluate expo-video's native imports when its module is absent.
const NativePlayer = requireOptionalNativeModule('ExpoVideo')
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- guard native imports on older installed builds
  ? (require('./HomeHeaderVideoPlayer') as typeof import('./HomeHeaderVideoPlayer')).HomeHeaderVideoPlayer
  : null;
export const HOME_HERO_VIDEO = 'https://images.gloceries.com/illustrations/hero-vt.mp4';
export function heroVideoHeight(width: number) { return Math.round(Math.max(88, Math.min(118, width * 0.28))); }
export function HomeHeaderVideo({ height: suppliedHeight, fullBleed = false }: { height?: number; fullBleed?: boolean } = {}) {
  const { width } = useWindowDimensions();
  const [topOffset, setTopOffset] = useState(0);
  const [failed, setFailed] = useState(false);
  const height = suppliedHeight ?? heroVideoHeight(width);
  if (!NativePlayer || failed) return null;
  return <View testID="home-header-hero-video" pointerEvents="none" accessible={false}
    onLayout={event => setTopOffset(event.nativeEvent.layout.y)} style={[styles.frame, { width, height }]}>
    <NativePlayer uri={HOME_HERO_VIDEO} fullBleed={fullBleed} topOffset={topOffset} height={height} onError={() => setFailed(true)} />
  </View>;
}
const styles = StyleSheet.create({ frame: { alignSelf: 'center', overflow: 'hidden' } });
