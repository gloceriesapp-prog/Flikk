// Online/offline shift switch for the home header: a pill track with a
// sliding white knob and the state label on the opposite side (grey
// "Offline" / green "Online"). Presentational + tap only — the header owns
// what going online/offline actually does. `busy` blocks double taps while
// the location check / PATCH /rider/status is in flight.

import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, Text } from 'react-native';

const TRACK_W = 108;
const TRACK_H = 38;
const KNOB = 30;
const PAD = (TRACK_H - KNOB) / 2;
const TRAVEL = TRACK_W - KNOB - PAD * 2;
const ON_BG = '#00A63E';
const OFF_BG = '#8E8E93';

interface Props {
  isOnline: boolean;
  busy: boolean;
  onPress: () => void;
}

export function ShiftToggle({ isOnline, busy, onPress }: Props) {
  const [x] = useState(() => new Animated.Value(isOnline ? TRAVEL : 0));

  useEffect(() => {
    Animated.spring(x, { toValue: isOnline ? TRAVEL : 0, useNativeDriver: true, bounciness: 4 }).start();
  }, [isOnline, x]);

  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityState={{ checked: isOnline, busy }}
      accessibilityLabel={isOnline ? 'Online, tap to go offline' : 'Offline, tap to go online'}
      className="justify-center rounded-full"
      style={{ width: TRACK_W, height: TRACK_H, backgroundColor: isOnline ? ON_BG : OFF_BG }}
    >
      <Text
        className="absolute text-[15px] font-semibold text-white"
        style={isOnline ? { left: 14 } : { right: 14 }}
      >
        {isOnline ? 'Online' : 'Offline'}
      </Text>
      <Animated.View
        className="items-center justify-center rounded-full bg-white"
        style={{ width: KNOB, height: KNOB, marginLeft: PAD, transform: [{ translateX: x }] }}
      >
        {busy ? <ActivityIndicator size="small" color={isOnline ? ON_BG : OFF_BG} /> : null}
      </Animated.View>
    </Pressable>
  );
}
