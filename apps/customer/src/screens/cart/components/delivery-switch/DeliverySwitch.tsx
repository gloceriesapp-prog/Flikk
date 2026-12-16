import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { FlashIcon } from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react-native';
import { actionColors } from '../../../../theme/tokens';
import { IconlyCalendar } from '../../../../components/icons/IconlyCalendar';
import { AppIcon } from '../../../../components/AppIcon';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../../features/language/translate';

const BRAND = actionColors.fill;
const TRACK = '#F3F3F5';
const TRACK_EDGE = '#E4E4E8';
const IDLE_INK = '#2A2D33';
const IDLE_HINT = '#6B6F76';
const PAD = 3;
const HEIGHT = 40;
const SLIDE_MS = 220;

interface Props {
  // true = Schedule side chosen.
  scheduled: boolean;
  // Quick-delivery estimate in minutes, shown on the Now side.
  nowMinutes: number;
  // Tag on the Schedule side: the chosen slot, or how far off the next one is.
  laterHint: string | null;
  onNow: () => void;
  onLater: () => void;
  // A side that can't be chosen for this cart shows greyed and ignores taps.
  nowDisabled?: boolean;
  laterDisabled?: boolean;
}

// Now / Schedule switch for the cart's delivery card. A pink thumb slides
// under the chosen side; that side's text turns white and its tag becomes a
// white pill with pink text.
export function DeliverySwitch({ scheduled, nowMinutes, laterHint, onNow, onLater, nowDisabled = false, laterDisabled = false }: Props) {
  useLanguageRender();
  const [width, setWidth] = useState(0);
  const progress = useSharedValue(scheduled ? 1 : 0);
  useEffect(() => {
    progress.value = withTiming(scheduled ? 1 : 0, { duration: SLIDE_MS, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
  }, [scheduled, progress]);
  const thumbWidth = Math.max(0, (width - PAD * 2) / 2);
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: progress.value * thumbWidth }] }), [thumbWidth]);

  return (
    <View className="flex-row rounded-full" style={{ padding: PAD, backgroundColor: TRACK, borderWidth: StyleSheet.hairlineWidth, borderColor: TRACK_EDGE }} accessibilityRole="radiogroup"
      onLayout={(event) => setWidth(event.nativeEvent?.layout?.width ?? 0)} testID="delivery-switch">
      {width > 0 && <Animated.View pointerEvents="none"
        style={[styles.thumb, { width: thumbWidth }, thumbStyle]} />}
      <Side active={!scheduled} disabled={nowDisabled} icon={FlashIcon} onPress={onNow}
        label={translateUI('ui.fe18013d93d22f4f', undefined, 'Now')}
        hint={translateUI('ui.switch_now_hint', { value1: nowMinutes }, '{value1} MINS')} />
      <Side active={scheduled} disabled={laterDisabled} scheduleIcon onPress={onLater}
        label={translateUI('ui.switch_schedule', undefined, 'Schedule')} hint={laterHint} />
    </View>
  );
}

function Side({ active, disabled, icon, scheduleIcon = false, label, hint, onPress }: { active: boolean; disabled: boolean; icon?: IconSvgElement; scheduleIcon?: boolean; label: string; hint: string | null; onPress: () => void }) {
  const ink = active ? '#FFFFFF' : IDLE_INK;
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="radio" accessibilityState={{ selected: active, disabled }}
      accessibilityLabel={hint ? `${label}, ${hint}` : label}
      className="flex-1 flex-row items-center justify-center gap-1.5 px-2" style={{ height: HEIGHT, opacity: disabled ? 0.4 : 1 }}>
      <View pointerEvents="none">{scheduleIcon ? <IconlyCalendar size={18} color={ink} /> : icon ? <AppIcon icon={icon} size={16} color={ink} fill={ink} /> : null}</View>
      <Text numberOfLines={1} className="text-[14.5px] font-semibold" style={{ color: ink, letterSpacing: 0.2 }}>{label}</Text>
      {hint ? (
        <View className="flex-shrink rounded-full px-1.5 py-[2px]" style={{ backgroundColor: active ? '#FFFFFF' : 'transparent' }}>
          <Text numberOfLines={1} className="text-[10px] font-semibold" style={{ color: active ? BRAND : IDLE_HINT, letterSpacing: 0.6 }}>{hint}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  thumb: { position: 'absolute', left: PAD, top: PAD, bottom: PAD, borderRadius: 999, backgroundColor: BRAND },
});
