// Slide bar — the one action button of the order alert and every trip step.
// Grab the dark knob and drag it right: a trail fills behind it; past 70% of
// the track it snaps to the end, shows a tick, buzzes, and fires onSlide.
// Let go short of that and it springs back. A slide (not a tap) so a bumped
// phone in a bike mount can't act by accident.
//
// Once the knob is grabbed the drag is never handed to a parent (scroll,
// sheet or swipe-back), so a slide can't be cut off half-way. One use per
// mount: give it a new `key` per step (or after a failed action) to reset.

import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, PanResponder, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Check, ChevronsRight } from 'lucide-react-native';
import { colors } from '../theme/tokens';

const TRACK_H = 64;
const KNOB = 52;
const PAD = (TRACK_H - KNOB) / 2;
const THRESHOLD = 0.7;

// primary: blue track, white label (accept, trip steps). success: green track,
// dark label — the final "Order delivered".
const TONES = {
  primary: { track: colors.primary, trail: 'rgba(255,255,255,0.22)', label: '#FFFFFF', hint: 'rgba(255,255,255,0.55)' },
  success: { track: '#5BD27A', trail: 'rgba(255,255,255,0.35)', label: colors.ink, hint: 'rgba(16,28,16,0.45)' },
} as const;

interface Props {
  label: string;
  busy: boolean;
  disabled?: boolean;
  tone?: keyof typeof TONES;
  onSlide: () => void;
}

export function SlideButton({ label, busy, disabled = false, tone = 'primary', onSlide }: Props) {
  const palette = TONES[tone];
  const [x] = useState(() => new Animated.Value(0));
  const [width, setWidth] = useState(0);
  const [done, setDone] = useState(false);
  const maxRef = useRef(0);
  const locked = disabled || busy || done;
  const max = Math.max(width - KNOB - PAD * 2, 0);

  const pan = useMemo(() => {
    const springBack = () => Animated.spring(x, { toValue: 0, useNativeDriver: true, bounciness: 8, speed: 14 }).start();
    return (
      // maxRef is only read inside the touch callbacks (event handlers, not
      // render), so the responder sees the live track width without being
      // rebuilt on every layout.
      // eslint-disable-next-line react-hooks/refs
      PanResponder.create({
        onStartShouldSetPanResponder: () => !locked,
        onMoveShouldSetPanResponder: (_, g) => !locked && Math.abs(g.dx) > 2,
        // Never let a parent take the drag once it has started.
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        },
        onPanResponderMove: (_, g) => x.setValue(Math.min(Math.max(g.dx, 0), maxRef.current)),
        onPanResponderRelease: (_, g) => {
          const end = maxRef.current;
          if (end > 0 && g.dx / end >= THRESHOLD) {
            setDone(true);
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            Animated.timing(x, { toValue: end, duration: 140, useNativeDriver: true }).start(() => onSlide());
          } else {
            springBack();
          }
        },
        onPanResponderTerminate: springBack,
      })
    );
  }, [locked, onSlide, x]);

  // The trail is a full-width bar slid in from the left, so it tracks the
  // knob on the native driver too.
  const trailShift = Animated.add(x, -max);
  const labelOpacity = x.interpolate({ inputRange: [0, Math.max(max * 0.5, 1)], outputRange: [1, 0], extrapolate: 'clamp' });

  return (
    <View
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        maxRef.current = Math.max(w - KNOB - PAD * 2, 0);
        setWidth(w);
      }}
      className="w-full justify-center overflow-hidden rounded-full"
      style={{ height: TRACK_H, backgroundColor: palette.track, opacity: disabled ? 0.45 : 1 }}
    >
      {width > 0 ? (
        <Animated.View
          pointerEvents="none"
          className="absolute rounded-full"
          style={{ top: PAD, bottom: PAD, left: PAD, width: max + KNOB, backgroundColor: palette.trail, transform: [{ translateX: trailShift }] }}
        />
      ) : null}

      <Animated.View pointerEvents="none" className="absolute w-full flex-row items-center justify-center pl-12" style={{ opacity: labelOpacity }}>
        <Text className="text-[16px] font-semibold" style={{ color: palette.label }}>
          {busy ? 'Working…' : label}
        </Text>
        <View className="absolute right-5">
          <ChevronsRight size={22} color={palette.hint} strokeWidth={2.2} />
        </View>
      </Animated.View>

      <Animated.View
        {...pan.panHandlers}
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityHint="Slide right to confirm"
        className="items-center justify-center rounded-full"
        style={{ width: KNOB, height: KNOB, marginLeft: PAD, backgroundColor: colors.ink, transform: [{ translateX: x }] }}
      >
        {busy ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : done ? (
          <Check size={24} color="#FFFFFF" strokeWidth={3} />
        ) : (
          <ChevronsRight size={24} color="#FFFFFF" strokeWidth={2.4} />
        )}
      </Animated.View>
    </View>
  );
}
