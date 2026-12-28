import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { Platform, StyleSheet, View } from 'react-native';
import type { HeaderDeliveryStatus } from './headerDeliveryStatus';
import { HighDemandBadge, RainNearbyBadge } from './HighDemandBadge';
import { APP_FONT } from '../../../theme/fonts';

export function DeliveryHeading({ minutes, maxMinutes, light, highDemand = false, rainNearby = false, status = 'normal' }: { minutes: number; maxMinutes?: number; light: boolean; highDemand?: boolean; rainNearby?: boolean; status?: HeaderDeliveryStatus }) {
  useLanguageRender();
  const extraRainRow = Platform.OS === 'android' && highDemand && rainNearby;
  const color = light ? '#000000' : '#FFFFFF';
  if (status === 'on_hold' || status === 'unavailable') return <Text accessibilityRole="header" style={[styles.text, { color }]}>{status === 'on_hold' ? translateUI("ui.abb83fdc04ce86b9", undefined, "Delivery on hold") : translateUI("ui.3848efcfecee07a6", undefined, "Currently unavailable")}</Text>;
  const minuteLabel = maxMinutes && maxMinutes > minutes ? `${minutes}–${maxMinutes}` : minutes;
  const label = translateUI('home.delivery.justMinutesAway', { minutes: minuteLabel }, 'Just {minutes} mins away');
  return <View>
    <View testID="home-delivery-status-row" style={[styles.heading, Platform.OS === 'android' && styles.androidHeading]}>
      <View testID="home-delivery-estimate" style={[styles.estimate, Platform.OS === 'android' && styles.androidEstimate]}>
        <View testID="home-delivery-heading" accessible accessibilityLabel={label} style={styles.container}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.text, { color }]}>{label}</Text>
        </View>
      </View>
      {highDemand && <HighDemandBadge />}
      {rainNearby && !extraRainRow && <RainNearbyBadge />}
    </View>
    {extraRainRow && <View style={styles.extraStatus}><RainNearbyBadge /></View>}
  </View>;
}

const styles = StyleSheet.create({
  // Android shares this row with the profile controls: reserve badge space
  // and fit the full ETA into the remaining width instead of wrapping it.
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 4, width: '100%' },
  estimate: { flexShrink: 0, maxWidth: '100%' },
  androidHeading: { flexWrap: 'nowrap' },
  androidEstimate: { flexShrink: 1, minWidth: 0 },
  extraStatus: { alignSelf: 'flex-start', marginTop: 4 },
  container: { width: '100%', minHeight: 28 },
  text: { fontFamily: APP_FONT.extrabold, fontSize: 22, lineHeight: 28, includeFontPadding: false },
});
