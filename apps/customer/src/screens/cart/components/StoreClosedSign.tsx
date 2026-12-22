import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeOut, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';

// Hanging "Sorry, we're closed" sign for the checkout header, drawn on a
// 280 x 170 reference canvas and scaled to `width`. The pin stays put; the
// cords and board swing together around it, then rest at -3deg.
const CANVAS = { w: 280, h: 170 };
const PIN = { x: 140, y: 14, r: 6 };
const BOARD = { x: 25, y: 50, w: 230, h: 113, r: 15, frame: 7, innerR: 9, inset: 1.4 };
const CORD = 4;
const INK = '#292B2B';
const RED = '#CF2928';
const REST = -3;
// Damped pendulum: each swing smaller, slower near the turn (sine easing).
const SWING = [[10, 330], [-7, 300], [4, 270], [-4, 240], [REST, 260]] as const; // ~1.4 s

export function StoreClosedSign({ width = 180, reopensAt }: { width?: number; reopensAt?: string }) {
  useLanguageRender();
  const reduceMotion = useReducedMotion();
  const angle = useSharedValue(reduceMotion ? REST : -14);
  useEffect(() => {
    if (reduceMotion) return;
    angle.set(withSequence(...SWING.map(([to, duration]) =>
      withTiming(to, { duration, easing: Easing.inOut(Easing.sin), reduceMotion: ReduceMotion.System }))));
  }, [angle, reduceMotion]);
  const scale = width / CANVAS.w;
  const height = CANVAS.h * scale;
  // Rotate around the pin, not the canvas centre.
  const swingStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.get()}deg` }] }));
  const pinOrigin = `${PIN.x * scale}px ${PIN.y * scale}px`;
  const closed = translateUI('ui.store_closed_sign', undefined, "Sorry, we're closed");
  const board = { x: BOARD.x + BOARD.frame / 2, y: BOARD.y + BOARD.frame / 2, w: BOARD.w - BOARD.frame, h: BOARD.h - BOARD.frame };
  const inner = { x: BOARD.x + BOARD.frame + 5, y: BOARD.y + BOARD.frame + 5, w: BOARD.w - 2 * BOARD.frame - 10, h: BOARD.h - 2 * BOARD.frame - 10 };

  return <Animated.View exiting={FadeOut.duration(200)} style={styles.root}
    accessible accessibilityRole="text" accessibilityLabel={reopensAt ? `${closed}. ${reopensAt}` : closed}>
    <View style={{ width, height }}>
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: pinOrigin }, swingStyle]}>
        <Svg width={width} height={height} viewBox={`0 0 ${CANVAS.w} ${CANVAS.h}`}>
          <Line x1={PIN.x} y1={PIN.y} x2={BOARD.x + 38} y2={BOARD.y + 2} stroke={INK} strokeWidth={CORD} strokeLinecap="round" />
          <Line x1={PIN.x} y1={PIN.y} x2={BOARD.x + BOARD.w - 38} y2={BOARD.y + 2} stroke={INK} strokeWidth={CORD} strokeLinecap="round" />
          {/* Frame drawn as a centred stroke, so the board is exactly 230 x 113. */}
          <Rect x={board.x} y={board.y} width={board.w} height={board.h} rx={BOARD.r - BOARD.frame / 2} fill={RED} stroke={INK} strokeWidth={BOARD.frame} />
          <Rect x={inner.x} y={inner.y} width={inner.w} height={inner.h} rx={BOARD.innerR} fill="none" stroke="#FFFFFF" strokeOpacity={0.65} strokeWidth={BOARD.inset} />
          <SvgText x={PIN.x + 2} y={BOARD.y + 36} textAnchor="middle" fill="#FFFFFF" fontFamily={APP_FONT.extrabold} fontSize={13} letterSpacing={4}>
            {translateUI('ui.store_closed_sign_top', undefined, "SORRY, WE'RE")}
          </SvgText>
          {/* Figtree italic is not bundled: slant ExtraBold around the text's own baseline. */}
          <G transform={`translate(${PIN.x} ${BOARD.y + 90}) skewX(-12)`}>
            <SvgText x={0} y={0} textAnchor="middle" fill="#FFFFFF" fontFamily={APP_FONT.extrabold} fontSize={46}>
              {translateUI('ui.store_closed_sign_word', undefined, 'CLOSED')}
            </SvgText>
          </G>
        </Svg>
      </Animated.View>
      {/* The pin never moves: drawn over the swinging layer. */}
      <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width={width} height={height} viewBox={`0 0 ${CANVAS.w} ${CANVAS.h}`}>
        <Circle cx={PIN.x} cy={PIN.y} r={PIN.r} fill={INK} />
      </Svg>
    </View>
    {reopensAt ? <Text style={styles.reopens}>{reopensAt}</Text> : null}
  </Animated.View>;
}

const styles = StyleSheet.create({
  root: { alignItems: 'center' },
  reopens: { marginTop: 2, fontFamily: APP_FONT.bold, fontSize: 13, lineHeight: 17, color: '#25352E', textAlign: 'center' },
});
