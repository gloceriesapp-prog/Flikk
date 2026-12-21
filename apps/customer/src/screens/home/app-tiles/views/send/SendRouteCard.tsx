import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { ArrowUpDownIcon, CenterFocusIcon, Location01Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../../../components/AppIcon';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { SEND, SEND_INSET } from './sendTheme';

interface Props {
  pickupAddress?: string;
  dropAddress?: string;
  onPickupPress?: () => void;
  onDropPress?: () => void;
  onSwap?: () => void;
  onContinue?: () => void;
  canContinue?: boolean;
}

// Controlled by SendRoutePlanner: pickup/drop stay independent of the grocery
// delivery address. The fallback keeps isolated design previews usable.
export function SendRouteCard({ pickupAddress, dropAddress, onPickupPress, onDropPress, onSwap, onContinue, canContinue = true }: Props = {}) {
  const pickup = pickupAddress?.trim();
  const drop = dropAddress?.trim();
  const canSwap = !!pickup && !!drop && !!onSwap;
  const [frames, setFrames] = useState({ pickup: { y: 12, height: 68 }, drop: { y: 92, height: 68 } });
  const measure = (field: 'pickup' | 'drop', event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    setFrames(previous => previous[field].y === y && previous[field].height === height
      ? previous : { ...previous, [field]: { y, height } });
  };
  const connectorTop = frames.pickup.y + frames.pickup.height / 2 + 17;
  const connectorEnd = frames.drop.y + frames.drop.height / 2 - 17;
  const swapTop = (frames.pickup.y + frames.pickup.height + frames.drop.y) / 2 - 17;
  const comingSoon = () => Alert.alert(translateCopy('Glo Send'),
    translateCopy('Pickup and drop booking is coming soon.'));
  return <View testID="send-route-card" style={styles.card}>
    <Pressable accessibilityRole="button" accessibilityLabel={translateCopy(pickup ? 'Change pickup address' : 'Where to pick up?')}
      onPress={onPickupPress ?? comingSoon} onLayout={event => measure('pickup', event)} className="active:opacity-80" style={[styles.field, styles.pickup]}>
      {pickup && <Text style={[styles.label, styles.pickupLabel]}>{translateCopy('Pickup location')}</Text>}
      <View style={[styles.iconBox, styles.pickupIcon]}><AppIcon icon={CenterFocusIcon} size={22} color={SEND.ink} strokeWidth={2} /></View>
      <View style={styles.copy}>
        <Text numberOfLines={2} style={pickup ? styles.address : styles.prompt}>
          {pickup || translateCopy('Where to pick up?')}
        </Text>
      </View>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={translateCopy(drop ? 'Change drop address' : 'Where to drop off?')}
      onPress={onDropPress ?? comingSoon} onLayout={event => measure('drop', event)} className="active:opacity-80" style={[styles.field, styles.drop]}>
      {drop && <Text style={[styles.label, styles.dropLabel]}>{translateCopy('Drop-off location')}</Text>}
      <View style={[styles.iconBox, styles.dropIcon]}><AppIcon icon={Location01Icon} size={22} color={SEND.ink} strokeWidth={2} /></View>
      <View style={styles.copy}>
        <Text numberOfLines={2} style={drop ? styles.address : styles.prompt}>
          {drop || translateCopy('Where to drop off?')}
        </Text>
      </View>
    </Pressable>
    <View pointerEvents="none" style={[styles.connector, { top: connectorTop, height: Math.max(0, connectorEnd - connectorTop) }]}>
      <Svg width={2} height="100%"><Line x1={1} y1={0} x2={1} y2="100%" stroke={ACCENT} strokeWidth={2} strokeDasharray="3 5" strokeLinecap="round" /></Svg>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Swap pickup and drop addresses')}
      accessibilityState={{ disabled: !canSwap }} disabled={!canSwap} onPress={onSwap}
      hitSlop={5} className="active:opacity-70" style={[styles.swap, { top: swapTop }]}>
      <AppIcon icon={ArrowUpDownIcon} size={19} color={canSwap ? SEND.ink : '#BABABA'} strokeWidth={2} />
    </Pressable>
    {!!pickup && !!drop && <>
      {!canContinue && <Text style={styles.routeError}>{translateCopy('Choose a different drop-off location.')}</Text>}
      <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Continue to payment')} accessibilityState={{ disabled: !canContinue || !onContinue }}
        disabled={!canContinue || !onContinue} onPress={onContinue} style={[styles.continue, (!canContinue || !onContinue) && styles.disabled]}>
        <Text style={styles.continueText}>{translateCopy('Continue to payment')}</Text>
      </Pressable>
    </>}
  </View>;
}

const ACCENT = SEND.yellow;
const styles = StyleSheet.create({
  card: { marginHorizontal: SEND_INSET, marginTop: 4, backgroundColor: '#FFFFFF', borderRadius: 23,
    borderCurve: 'continuous', padding: 12, gap: 12, borderWidth: 1, borderColor: '#E9E9E9' },
  field: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 14,
    borderRadius: 16, borderCurve: 'continuous', borderWidth: 1 },
  pickup: { backgroundColor: ACCENT, borderColor: ACCENT },
  drop: { backgroundColor: '#FFFFFF', borderColor: '#DEDEDE' },
  iconBox: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  pickupIcon: { backgroundColor: 'rgba(255,255,255,0.32)' },
  dropIcon: { backgroundColor: '#FFF3CF' },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  prompt: { fontFamily: SEND.font.semibold, fontSize: 16, lineHeight: 22, color: SEND.ink },
  label: { position: 'absolute', left: 58, top: -9, paddingHorizontal: 4, fontFamily: SEND.font.semibold, fontSize: 12, lineHeight: 17, color: SEND.ink },
  pickupLabel: { backgroundColor: ACCENT },
  dropLabel: { backgroundColor: '#FFFFFF' },
  address: { fontFamily: SEND.font.semibold, fontSize: 14, lineHeight: 19, color: SEND.ink },
  continue: { minHeight: 50, borderRadius: 25, backgroundColor: '#F81947', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  continueText: { fontFamily: SEND.font.semibold, fontSize: 16, lineHeight: 22, color: '#FFFFFF' },
  disabled: { opacity: 0.45 },
  routeError: { fontFamily: SEND.font.semibold, fontSize: 12, color: '#B42318' },
  connector: { position: 'absolute', left: 42, width: 2, zIndex: 1 },
  swap: { position: 'absolute', right: 25, width: 34, height: 34, borderRadius: 10, backgroundColor: '#FFFFFF',
    borderWidth: 1, borderColor: '#DEDEDE', alignItems: 'center', justifyContent: 'center', zIndex: 2 },
});
