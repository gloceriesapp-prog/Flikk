import { ALL_HEADER_GRADIENT, ALL_HEADER_VIDEO_OVERLAY, paletteForHeaderColor } from '../../header-theme/homeHeaderPalette';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, AppState, StyleSheet } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { LinearGradient } from 'expo-linear-gradient';
import { HOME_HEADER_COLOR, useHomeHeaderThemeStore } from '../../header-theme/homeHeaderTheme';

export function HomeHeaderVideoPlayer({ uri, onError, topOffset = 0, height = 110, fullBleed = false }: { uri: string; onError: () => void; topOffset?: number; height?: number; fullBleed?: boolean }) {
  const focused = useIsFocused();
  const [hasFrame, setHasFrame] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [reduceMotion, setReduceMotion] = useState(true);
  const colour = useHomeHeaderThemeStore(s => s.color ?? HOME_HEADER_COLOR);
  const palette = paletteForHeaderColor(colour);
  const bottomColour = fullBleed ? ALL_HEADER_GRADIENT[ALL_HEADER_GRADIENT.length - 1]! : palette.headerTo ?? colour;
  const progress = topOffset / Math.max(1, topOffset + height);
  const topColour = palette.headerTo ? blendColour(palette.header, palette.headerTo, progress) : colour;
  const player = useVideoPlayer({ uri, useCaching: true }, instance => {
    instance.loop = true;
    instance.playbackRate = 0.6;
    instance.muted = true;
    instance.audioMixingMode = 'mixWithOthers';
    instance.staysActiveInBackground = false;
    instance.showNowPlayingNotification = false;
  });
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted) setReduceMotion(value); }).catch(() => {});
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    const app = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => { mounted = false; motion.remove(); app.remove(); };
  }, []);
  useEffect(() => {
    if (focused && foreground && !reduceMotion) player.play(); else player.pause();
  }, [focused, foreground, reduceMotion, player]);
  useEffect(() => {
    const status = player.addListener('statusChange', event => { if (event.status === 'error') onError(); });
    return () => status.remove();
  }, [player, onError]);
  return <>
    <VideoView player={player} style={[StyleSheet.absoluteFill, { opacity: hasFrame ? 1 : 0, backgroundColor: 'transparent' }]} onFirstFrameRender={() => setHasFrame(true)} contentFit="cover" nativeControls={false}
      surfaceType="textureView" fullscreenOptions={{ enable: false }} allowsPictureInPicture={false} allowsVideoFrameAnalysis={false} />
    {fullBleed && <LinearGradient pointerEvents="none" colors={ALL_HEADER_VIDEO_OVERLAY} locations={[0, 0.48, 1]} style={StyleSheet.absoluteFill} />}
    {!fullBleed && <LinearGradient pointerEvents="none" colors={[topColour, `${topColour}00`]} style={styles.topFade} />}
    <LinearGradient pointerEvents="none" colors={[`${bottomColour}00`, bottomColour]} style={[styles.bottomFade, fullBleed && { height: 42 }]} />
  </>;
}
const styles = StyleSheet.create({
  topFade: { position: 'absolute', top: 0, left: 0, right: 0, height: 18 },
  bottomFade: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 18 },
});

// Match the exact point in HomeHeaderGradient behind the banner.
function blendColour(start: string, end: string, progress: number): string {
  const a = parseInt(start.slice(1), 16), b = parseInt(end.slice(1), 16);
  return '#' + [16, 8, 0].map(shift => Math.round(((a >> shift) & 255) * (1 - progress) + ((b >> shift) & 255) * progress).toString(16).padStart(2, '0')).join('');
}
