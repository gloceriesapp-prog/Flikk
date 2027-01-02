import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { Platform, StyleSheet, View } from 'react-native';
import type { HeaderDeliveryStatus } from './headerDeliveryStatus';
import { HighDemandBadge, RainNearbyBadge } from './HighDemandBadge';
import { APP_FONT } from '../../../theme/fonts';

export function DeliveryHeading({ minutes, maxMinutes, light, highDemand = false, rainNearby = false, status = 'normal' }: { minutes: number; maxMinutes?: number; light: boolean; highDemand?: boolean; rainNearby?: boolean; status?: HeaderDeliveryStatus }) {
  useLanguageRender();
  const color = light ? '#000000' : '#FFFFFF';
  const android = Platform.OS === 'android';
  // Android: Admin's header state as two one-line rows, a short reason over the
  // estimate (or over what is happening when there is no estimate).
  const eyebrow = (text: string) => <Text testID="home-delivery-eyebrow" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.eyebrow, { color }]}>{text}</Text>;
  if (android && (status === 'on_hold' || status === 'unavailable')) return <View>
    {eyebrow(status === 'on_hold' ? translateUI('home.delivery.onHold', undefined, 'Delivery is on hold') : translateUI('home.delivery.isCurrently', undefined, 'Delivery is currently'))}
    <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.text, styles.androidText, { color }]}>{status === 'on_hold' ? translateUI('home.delivery.checkLater', undefined, 'Check back later') : translateUI('home.delivery.unavailable', undefined, 'Unavailable')}</Text>
  </View>;
  if (status === 'on_hold' || status === 'unavailable') return <Text accessibilityRole="header" style={[styles.text, { color }]}>{status === 'on_hold' ? translateUI("ui.abb83fdc04ce86b9", undefined, "Delivery on hold") : translateUI("ui.3848efcfecee07a6", undefined, "Currently unavailable")}</Text>;
  const minuteLabel = maxMinutes && maxMinutes > minutes ? `${minutes}–${maxMinutes}` : minutes;
  const label = translateUI('home.delivery.minutes', { minutes: minuteLabel }, '{minutes} minutes');
  const reason = highDemand && rainNearby ? translateUI('home.delivery.rainAndDemand', undefined, 'Rain and high demand')
    : highDemand ? translateUI('home.delivery.highDemand', undefined, 'High demand, may take longer')
      : rainNearby ? translateUI('home.delivery.rain', undefined, 'Rain nearby, may take longer')
        : translateUI('home.delivery.getIn', undefined, 'Get it in');
  return <View>
    {android && eyebrow(reason)}
    <View testID="home-delivery-status-row" style={[styles.heading, Platform.OS === 'android' && styles.androidHeading]}>
      <View testID="home-delivery-estimate" style={[styles.estimate, Platform.OS === 'android' && styles.androidEstimate]}>
        <View testID="home-delivery-heading" accessible accessibilityLabel={label} style={[styles.container, Platform.OS === 'android' && styles.androidContainer]}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.text, Platform.OS === 'android' && styles.androidText, { color }]}>{label}</Text>
        </View>
      </View>
      {!android && highDemand && <HighDemandBadge />}
      {!android && rainNearby && <RainNearbyBadge />}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  // Android shares this row with the profile controls: fit the full ETA into
  // the remaining width instead of wrapping it.
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 4, width: '100%' },
  estimate: { flexShrink: 0, maxWidth: '100%' },
  androidHeading: { flexWrap: 'nowrap' },
  androidEstimate: { flexShrink: 1, minWidth: 0 },
  container: { width: '100%', minHeight: 34 },
  eyebrow: { fontFamily: APP_FONT.extrabold, fontSize: 13, lineHeight: 17, includeFontPadding: false },
  androidContainer: { minHeight: 29 },
  androidText: { fontSize: 24, lineHeight: 29, letterSpacing: -0.4 },
  text: { fontFamily: APP_FONT.extrabold, fontSize: 28, lineHeight: 34, letterSpacing: -0.8, includeFontPadding: false },
});
