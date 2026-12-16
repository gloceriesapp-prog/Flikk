// Quick-category row decoration: the active tab's scalloped glow, the soft
// tile behind each inactive icon, and the wavy track under the row.
import { StyleSheet, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedProps, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { fadeProgress } from '../header-theme/homeHeaderTheme';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

// Every tab shares one icon box: the tile and the icon are centred on the
// same line (ICON_CENTER), so icons and labels align across the row.
export const BURST_HEIGHT = 66;
export const TILE_HEIGHT = 50;
export const TILE_RADIUS = 16;
export const ICON_CENTER = 38;
// One shared floor: inactive tiles and the active badge end on this line.
export const TILE_BOTTOM = ICON_CENTER + TILE_HEIGHT / 2;
// The wave strip is exactly the wave plus its bold stroke: it is the row's
// last line, nothing is drawn or spaced below it.
export const WAVE_AMPLITUDE = 2.5;
export const WAVE_STROKE = 3.6;
export const WAVE_HEIGHT = WAVE_AMPLITUDE * 2 + WAVE_STROKE;
// Overlap inside the filled portion, above the highest wave point. This
// closes fractional-pixel seams without flattening the curved bottom edge.
export const WAVE_JOIN_OVERLAP = 1;

// The active badge: a soft cloud with a straight foot, gently pointed
// at the sides, with a raised bump in the top centre for the icon to pop into.
export function burstPath(w: number, h: number): string {
  const p = (x: number, y: number) => `${(x * w).toFixed(2)} ${(y * h).toFixed(2)}`;
  return [
    `M${p(0.08, 1)}`,
    `C${p(0.04, 1)} ${p(0.03, 0.94)} ${p(0.04, 0.84)}`, // tight bottom-left corner
    `C${p(0.06, 0.62)} ${p(0, 0.58)} ${p(0.02, 0.52)}`, // left point
    `C${p(0.06, 0.4)} ${p(0.18, 0.42)} ${p(0.24, 0.34)}`, // left shoulder
    `C${p(0.3, 0.24)} ${p(0.32, 0.06)} ${p(0.5, 0.02)}`, // up to the bump
    `C${p(0.68, 0.06)} ${p(0.7, 0.24)} ${p(0.76, 0.34)}`, // down from the bump
    `C${p(0.82, 0.42)} ${p(0.94, 0.4)} ${p(0.98, 0.52)}`, // right shoulder
    `C${p(1, 0.58)} ${p(0.94, 0.62)} ${p(0.96, 0.74)}`, // right point
    `C${p(0.97, 0.94)} ${p(0.96, 1)} ${p(0.92, 1)}`, // tight bottom-right corner, flat foot
    'Z',
  ].join(' ');
}

// A sine-like wave of quadratic curves; `period` divides the tab width so a
// segment starting at any tab edge lines up with the track behind it.
// Centred in the strip: the bold stroke's lowest point touches the strip's
// bottom, which is the bottom of the whole header.
export function wavePath(width: number, period: number, amplitude = WAVE_AMPLITUDE, mid = WAVE_HEIGHT / 2): string {
  const half = period / 2;
  let d = `M0 ${mid}`;
  for (let x = 0, up = true; x < width; x += half, up = !up)
    d += ` Q${(x + half / 2).toFixed(2)} ${(up ? mid - amplitude * 2 : mid + amplitude * 2).toFixed(2)} ${(x + half).toFixed(2)} ${mid}`;
  return d;
}

// The badge is taller than a tile but stands on the same floor (TILE_BOTTOM),
// so every tab lines up; the picked icon rests on that floor and pokes out
// of the top.
export const BADGE_HEIGHT = 56;

// At rest a white glow on the header colour; once the row has faded to white
// on scroll, the same cloud filled with the brand pink so the picked tab
// still stands out. They cross-fade with the row.
export const SCROLLED_ACTIVE = '#F81947';
const SCROLLED_ACTIVE_LIGHT = '#F81947';
export function ActiveBurst({ width, light, scroll }: { width: number; light: boolean; scroll?: SharedValue<number> }) {
  const w = Math.round(Math.min(width - 6, 76));
  const path = burstPath(w, BADGE_HEIGHT);
  const restingScroll = useSharedValue(0);
  const progress = scroll ?? restingScroll;
  const glowStyle = useAnimatedStyle(() => ({ opacity: 1 - fadeProgress(progress.value) }));
  const inkStyle = useAnimatedStyle(() => ({ opacity: fadeProgress(progress.value) }));
  return (
    <View pointerEvents="none" testID="category-tab-burst" style={{ position: 'absolute', top: TILE_BOTTOM - BADGE_HEIGHT, left: (width - w) / 2, width: w, height: BADGE_HEIGHT }}>
      <Animated.View style={[StyleSheet.absoluteFill, glowStyle]}>
        <Svg width={w} height={BADGE_HEIGHT}>
          <Defs>
            {/* Brightest at the top centre behind the icon, fading to the edges. */}
            <RadialGradient id="burst" cx="50%" cy="30%" rx="62%" ry="78%" fx="50%" fy="25%">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={light ? 1 : 0.85} />
              <Stop offset="0.55" stopColor="#FFFFFF" stopOpacity={light ? 0.75 : 0.45} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={light ? 0.25 : 0.12} />
            </RadialGradient>
          </Defs>
          <Path d={path} fill="url(#burst)" />
        </Svg>
      </Animated.View>
      <Animated.View testID="category-tab-burst-ink" style={[StyleSheet.absoluteFill, inkStyle]}>
        <Svg width={w} height={BADGE_HEIGHT}>
          <Defs>
            <LinearGradient id="burstBrand" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={SCROLLED_ACTIVE_LIGHT} />
              <Stop offset="1" stopColor={SCROLLED_ACTIVE} />
            </LinearGradient>
          </Defs>
          <Path d={path} fill="url(#burstBrand)" />
        </Svg>
      </Animated.View>
    </View>
  );
}

export function IconTile({ width, light }: { width: number; light: boolean }) {
  const w = Math.round(width - 10);
  return <View pointerEvents="none" style={{ position: 'absolute', top: ICON_CENTER - TILE_HEIGHT / 2, left: (width - w) / 2, width: w, height: TILE_HEIGHT,
    borderRadius: TILE_RADIUS, backgroundColor: light ? 'rgba(16,28,16,0.07)' : 'rgba(0,0,0,0.16)' }} />;
}

const AnimatedPath = Animated.createAnimatedComponent(Path);

// Only the area ABOVE the wave is filled. Below it stays transparent so the
// next section can meet the custom edge without a rectangular header strip.
export function waveFillPath(width: number, period: number): string {
  return `${wavePath(width, period)}L${width} 0H0Z`;
}
export function WaveTrack({ width, period, tint, scroll }: { width: number; period: number; tint: SharedValue<string>; scroll: SharedValue<number> }) {
  const fillProps = useAnimatedProps(() => ({
    fill: interpolateColor(fadeProgress(scroll.value), [0, 1], [tint.value, '#FFFFFF']),
  }));
  return (
    <Svg pointerEvents="none" width={width} height={WAVE_HEIGHT} style={{ position: 'absolute', left: 0, bottom: 0 }}>
      <AnimatedPath d={waveFillPath(width, period)} animatedProps={fillProps} />
    </Svg>
  );
}
// The bold wave on the edge under the selected tab (slides with it).
export function WaveSegment({ width, period, color }: { width: number; period: number; color: string }) {
  return (
    <Svg pointerEvents="none" width={width} height={WAVE_HEIGHT}>
      <Path d={wavePath(width, period)} stroke={color} strokeWidth={WAVE_STROKE} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

// Shows its children only as the row fades to white on scroll (e.g. an ink
// copy of the bold wave over the white one on dark headers).
export function ShowOnScroll({ scroll, children }: { scroll: SharedValue<number>; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({ opacity: fadeProgress(scroll.value) }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>{children}</Animated.View>;
}
