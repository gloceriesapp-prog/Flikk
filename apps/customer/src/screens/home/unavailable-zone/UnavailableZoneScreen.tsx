// Full-screen replacement for Home when no shop delivers to the picked
// location (useNearestStore's isServiceable, a server-side distance check).
// Where you are, a short "not here yet", where we do deliver, our social pages, and one
// button to ask for the app here. Every text is editable in admin (App copy).

import { useState } from 'react';
import { CheckmarkCircle02Icon, ChevronRightIcon } from '@hugeicons/core-free-icons';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppIcon } from '../../../components/AppIcon';
import { SocialLinksRow } from '../../../components/BrandFooter';
import { ScreenStatusBar as StatusBar } from '../../../components/ScreenStatusBar';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import { useCopy } from '../../../api/appConfig';
import { useAuthStore } from '../../../store/useAuthStore';
import { subscribeAreaWaitlist } from '../../../api/areaUpvotes';
import { useAreaUpvote } from '../../../hooks/useAreaUpvote';
import { useLocationStore } from '../../../store/useLocationStore';
import { actionColors } from '../../../theme/tokens';
import { APP_FONT } from '../../../theme/fonts';
import type { AppStackParamList } from '../../../navigation/types';
import { DeliveryModeSwitcher } from '../components/DeliveryModeSwitcher';
import { readablePlace } from './liveCoverage';
import { useLiveCoverage } from './useLiveCoverage';
import { LocationPromptSheet } from './LocationPromptSheet';

const ARTWORK = require('../../../../assets/illustrations/coming-soon.webp');
const ARTWORK_RATIO = 1200 / 416;
// Built-in titles an older server can still send; a title typed in admin wins.
const OLD_TITLES = ['We’re on our way to you.', 'Your Area Could Be Next!', 'Not in your lane just yet', 'Coming soon\nto your city'];
const TITLE = 'Not here yet,\nbut on our way';

/** Admin types the places separated by commas or bullets. */
export function liveAreaLine(raw: string): string {
  return raw.split(/[,•]/).map((area) => area.trim()).filter(Boolean).join(' • ');
}

export function UnavailableZoneScreen() {
  useLanguageRender();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const configuredTitle = useCopy('serviceability.unavailable.title');
  const title = !configuredTitle || OLD_TITLES.includes(configuredTitle) ? TITLE : configuredTitle;
  const message = useCopy('serviceability.unavailable.message');
  const liveHeading = useCopy('serviceability.unavailable.liveHeading');
  const liveAreas = liveAreaLine(useCopy('serviceability.unavailable.liveAreas'));
  const followHeading = useCopy('serviceability.unavailable.followHeading');
  const buttonLabel = useCopy('serviceability.unavailable.button');
  const changeLabel = useCopy('serviceability.unavailable.changeLocation');
  const heading = useCopy('serviceability.unavailable.locationHeading');
  const offerTitle = useCopy('serviceability.unavailable.offerTitle');
  const offerAction = useCopy('serviceability.unavailable.offerAction');
  const sentLabel = useCopy('serviceability.unavailable.sent');
  const notifyNote = useCopy('serviceability.unavailable.notifyNote');
  const isFocused = useIsFocused();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const location = useLocationStore((s) => s.location);
  const placeName = readablePlace(location?.addressLabel?.trim() || location?.city?.trim() || 'Set your location');
  const { offer, acceptOffer, need, enable } = useLiveCoverage();
  // The popup shows once per visit; after "Not now" the link under the address reopens it.
  const [promptClosed, setPromptClosed] = useState(false);
  const enableLink = useCopy('serviceability.unavailable.enableLink');
  const { voted, submitting, upvote } = useAreaUpvote();
  const customerId = useAuthStore(state => state.customerId);
  const spot = JSON.stringify([customerId, location?.latitude, location?.longitude]);
  const [notifiedSpot, setNotifiedSpot] = useState<string | null>(null);
  const changeLocation = () => navigation.navigate('SelectLocation');
  // Smaller phones get a smaller title, so it keeps to two lines.
  const titleSize = Math.min(38, Math.round(width * 0.094));

  // One tap records the demand and, for a signed-in customer, also asks to be
  // told when this spot is covered. Only a confirmed request is promised.
  const requestArea = async () => {
    if (!location) return changeLocation();
    if (!(await upvote()) || !customerId) return;
    try {
      await subscribeAreaWaitlist(location);
      setNotifiedSpot(spot);
    } catch {
      // The vote is saved; the notify request is an extra.
    }
  };

  return (
    <View style={styles.screen}>
      {isFocused && <StatusBar style="dark" />}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={changeLocation} style={styles.place}
          accessibilityRole="button" accessibilityLabel={translateUI("ui.ecc787eab22423c6", {value1: placeName}, "Selected area: {value1}. Change location")}>
          <View style={styles.placeHeading}>
            <Text maxFontSizeMultiplier={1.3} style={styles.heading}>{heading}</Text>
            <AppIcon icon={ChevronRightIcon} size={16} color={INK} strokeWidth={2.2} />
          </View>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={styles.address}>{placeName}</Text>
        </Pressable>
        <DeliveryModeSwitcher light showWishlist={false} />
      </View>

      {need && promptClosed ? (
        <Pressable accessibilityRole="button" onPress={() => setPromptClosed(false)} style={styles.enable}>
          <Text maxFontSizeMultiplier={1.25} style={styles.enableText}>{enableLink}</Text>
        </Pressable>
      ) : null}

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.15} style={[styles.title, { fontSize: titleSize, lineHeight: Math.round(titleSize * 1.2) }]}>{title}</Text>
        <Text maxFontSizeMultiplier={1.3} style={styles.message}>{message}</Text>

        {offer ? (
          <Pressable accessibilityRole="button" onPress={acceptOffer} style={styles.offer}>
            <View style={styles.offerText}>
              <Text style={styles.offerTitle}>{offerTitle}</Text>
              <Text numberOfLines={1} style={styles.offerAddress}>{readablePlace(offer.addressLabel)}</Text>
            </View>
            <Text style={styles.offerTitle}>{offerAction}</Text>
          </Pressable>
        ) : null}

        <Image source={ARTWORK} style={styles.artwork} resizeMode="contain" accessible={false} />

        {liveAreas ? (
          <View style={styles.live}>
            <Text maxFontSizeMultiplier={1.3} style={styles.sectionHeading}>{liveHeading}</Text>
            <Text maxFontSizeMultiplier={1.3} style={styles.areas}>{liveAreas}</Text>
          </View>
        ) : null}

        <View style={styles.follow}>
          <Text maxFontSizeMultiplier={1.3} style={styles.sectionHeading}>{followHeading}</Text>
          <SocialLinksRow plain />
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 6 }]}>
        <Pressable onPress={requestArea} disabled={voted || submitting} accessibilityRole="button"
          accessibilityState={{ disabled: voted || submitting }} className="active:opacity-80">
          {/* The fill is a plain View: NativeWind drops a style function on Pressable. */}
          <View style={[styles.button, voted && styles.buttonDone]}>
            {submitting ? <ActivityIndicator size="small" color="#FFFFFF" />
              : voted ? <AppIcon icon={CheckmarkCircle02Icon} size={19} color="#FFFFFF" /> : null}
            <Text maxFontSizeMultiplier={1.25} style={styles.buttonText}>{voted ? sentLabel : buttonLabel}</Text>
          </View>
        </Pressable>
        {notifiedSpot === spot ? <Text style={styles.note}>{notifyNote}</Text> : null}
        <Pressable accessibilityRole="button" onPress={changeLocation} style={styles.change}>
          <Text maxFontSizeMultiplier={1.25} style={styles.changeText}>{changeLabel}</Text>
        </Pressable>
      </View>

      <LocationPromptSheet need={need} visible={isFocused && !!need && !promptClosed}
        onClose={() => setPromptClosed(true)}
        onEnable={() => { setPromptClosed(true); void enable(); }} />
    </View>
  );
}

const INK = '#333333', SOFT = '#5E5E5E';

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20, paddingBottom: 8 },
  place: { flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center' },
  placeHeading: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  heading: { fontFamily: APP_FONT.bold, fontSize: 16, lineHeight: 22, color: INK },
  address: { fontFamily: APP_FONT.regular, fontSize: 12.5, lineHeight: 17, color: '#6B6B6B' },
  enable: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 20 },
  enableText: { fontFamily: APP_FONT.bold, fontSize: 13, color: actionColors.fill },
  scroll: { flex: 1 },
  content: { flexGrow: 1, alignItems: 'center', paddingTop: 20, paddingBottom: 24 },
  title: { fontFamily: APP_FONT.extrabold, color: INK, textAlign: 'center', paddingHorizontal: 20, letterSpacing: -0.5 },
  message: { fontFamily: APP_FONT.regular, fontSize: 18, lineHeight: 25, color: SOFT, textAlign: 'center', marginTop: 14, paddingHorizontal: 20, maxWidth: 340 },
  offer: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 20, marginHorizontal: 20, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#101C10' },
  offerText: { flex: 1, minWidth: 0 },
  offerTitle: { fontFamily: APP_FONT.bold, fontSize: 14, color: '#FFFFFF' },
  offerAddress: { fontFamily: APP_FONT.regular, fontSize: 12, color: '#C9CFC9' },
  artwork: { width: '92%', maxWidth: 420, height: undefined, aspectRatio: ARTWORK_RATIO, marginTop: 40 },
  live: { alignItems: 'center', marginTop: 24, paddingHorizontal: 20, gap: 6 },
  sectionHeading: { fontFamily: APP_FONT.medium, fontSize: 16, lineHeight: 22, color: SOFT, textAlign: 'center' },
  areas: { fontFamily: APP_FONT.bold, fontSize: 14, lineHeight: 21, color: INK, textAlign: 'center' },
  follow: { alignItems: 'center', marginTop: 40 },
  footer: { paddingHorizontal: 20, paddingTop: 12, backgroundColor: '#FFFFFF', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E5E7EB', elevation: 12, shadowColor: '#000000', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: -4 } },
  button: { minHeight: 48, borderRadius: 999, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20, backgroundColor: actionColors.fill },
  buttonDone: { backgroundColor: actionColors.muted },
  buttonText: { flexShrink: 1, textAlign: 'center', fontFamily: APP_FONT.bold, fontSize: 15, color: '#FFFFFF' },
  note: { fontFamily: APP_FONT.regular, fontSize: 12, color: SOFT, textAlign: 'center', paddingTop: 8 },
  change: { minHeight: 44, marginTop: 4, alignItems: 'center', justifyContent: 'center' },
  changeText: { fontFamily: APP_FONT.bold, fontSize: 14, color: actionColors.fill },
});
