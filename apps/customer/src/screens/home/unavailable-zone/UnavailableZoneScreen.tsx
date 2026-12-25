import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { useCopy } from '../../../api/appConfig';
// Full-screen replacement for Home when no shop delivers to the picked
// location (useNearestStore's isServiceable, a server-side distance check).
// Only four things: where you are, why there is nothing to order, the
// categories as a preview, and one button to ask for Gloceries here.

import { useState } from 'react';
import { CheckmarkCircle02Icon, ChevronDownIcon, ThumbsUpIcon, Location01Icon } from '@hugeicons/core-free-icons';
import { Alert, ActivityIndicator, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppIcon } from '../../../components/AppIcon';
import { CategorySections } from '../../../components/CategorySections/CategorySections';
import { useAuthStore } from '../../../store/useAuthStore';
import { subscribeAreaWaitlist } from '../../../api/areaUpvotes';
import { useAreaUpvote } from '../../../hooks/useAreaUpvote';
import { useLocationStore } from '../../../store/useLocationStore';
import { colors } from '../../../theme/tokens';
import type { AppStackParamList } from '../../../navigation/types';
import { AreaArtwork, RANGE_COLORS, ZigzagEdge } from './AreaArtwork';
import { readablePlace } from './liveCoverage';
import { useLiveCoverage } from './useLiveCoverage';
import { DeliveryModeSwitcher } from '../components/DeliveryModeSwitcher';
import { HomeSearchBar } from '../components/HomeSearchBar';
import { HomeSearchActions } from '../top-header/HomeSearchActions';
import { ScreenStatusBar as StatusBar } from '../../../components/ScreenStatusBar';

// Built-in titles an older server can still send; a title typed in admin wins.
const OLD_TITLES = ['We’re on our way to you.', 'Your Area Could Be Next!'];
const TITLE = 'Not in your lane just yet';

export function UnavailableZoneScreen() {
  useLanguageRender();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { wash, rust, ink, soft } = RANGE_COLORS;
  const configuredTitle = useCopy('serviceability.unavailable.title');
  const title = !configuredTitle || OLD_TITLES.includes(configuredTitle) ? TITLE : configuredTitle;
  const badge = useCopy('serviceability.unavailable.badge');
  const message = useCopy('serviceability.unavailable.message');
  const buttonLabel = useCopy('serviceability.unavailable.button');
  const heading = useCopy('serviceability.unavailable.locationHeading');
  const movePin = useCopy('serviceability.unavailable.movePin');
  const liveButton = useCopy('serviceability.unavailable.liveButton');
  const locatingLabel = useCopy('serviceability.unavailable.locating');
  const offerTitle = useCopy('serviceability.unavailable.offerTitle');
  const offerAction = useCopy('serviceability.unavailable.offerAction');
  const sentLabel = useCopy('serviceability.unavailable.sent');
  const notifyNote = useCopy('serviceability.unavailable.notifyNote');
  const alertTitle = useCopy('serviceability.unavailable.alertTitle');
  const alertMessage = useCopy('serviceability.unavailable.alertMessage');
  const isFocused = useIsFocused();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const location = useLocationStore((s) => s.location);
  const placeName = readablePlace(location?.addressLabel?.trim() || location?.city?.trim() || 'Set your location');
  const { locating, offer, acceptOffer, useLiveLocation: findMe } = useLiveCoverage();
  const { voted, submitting, upvote } = useAreaUpvote();
  const customerId = useAuthStore(state => state.customerId);
  const spot = JSON.stringify([customerId, location?.latitude, location?.longitude]);
  const [notifiedSpot, setNotifiedSpot] = useState<string | null>(null);
  const changeLocation = () => navigation.navigate('SelectLocation');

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
  const explainOrdering = () => Alert.alert(
    alertTitle,
    alertMessage,
    [{ text: 'Change location', onPress: changeLocation }, { text: 'OK', style: 'cancel' }],
  );

  return (
    <View className="flex-1 bg-white">
      {isFocused && <StatusBar style="dark" />}
      {/* Same header pieces and sizes as Home; the search row stays pinned. */}
      <View style={{ height: insets.top, backgroundColor: wash }} />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 120 }} bounces={false} stickyHeaderIndices={[1]}>
        <View style={{ backgroundColor: wash, paddingHorizontal: 16, paddingTop: 10, minHeight: 64 }}>
          <View className="flex-row items-center justify-between">
            <Pressable onPress={changeLocation} className="min-w-0 flex-1 pr-3"
              accessibilityRole="button" accessibilityLabel={translateUI("ui.ecc787eab22423c6", {value1: placeName}, "Selected area: {value1}. Change location")}>
              <Text className="text-[22px] font-extrabold leading-[28px]" style={{ color: ink }}>{heading}</Text>
              <View className="flex-row items-center gap-0.5">
                <Text numberOfLines={1} className="shrink text-lg font-semibold" style={{ color: soft }}>{placeName}</Text>
                <AppIcon icon={ChevronDownIcon} size={16} color={soft} strokeWidth={2.2} />
              </View>
            </Pressable>
            <DeliveryModeSwitcher light showWishlist={false} />
          </View>
        </View>

        <View className="flex-row items-end gap-2 px-4 pt-1" style={{ backgroundColor: wash }}>
          <View className="flex-1">
            <HomeSearchBar onPress={explainOrdering} borderClassName="border border-[#EBCFB8]" surfaceClassName="bg-white" />
          </View>
          <HomeSearchActions />
        </View>

        <View>
          <View className="px-5 pt-7" style={{ backgroundColor: wash }}>
            {/* The notice hangs from the search bar on two threads. */}
            {[52, 196].map(left => (
              <View key={left} style={{ position: 'absolute', top: 0, left, width: 1.5, height: 30, backgroundColor: rust }} />
            ))}
            <View className="self-start rounded-lg px-3 py-1.5" style={{ backgroundColor: rust }}>
              <Text className="text-[12px] font-extrabold tracking-[0.6px] text-white">{badge}</Text>
            </View>
            <View className="flex-row items-end gap-2 pt-3">
              <View className="min-w-0 flex-1 gap-2 pb-4">
                <Text accessibilityRole="header" className="text-[22px] font-extrabold leading-[28px] tracking-[-0.4px]" style={{ color: ink }}>{title}</Text>
                <Pressable accessibilityRole="button" onPress={changeLocation} className="min-h-11 justify-center">
                  <Text className="text-[13px] font-semibold leading-5" style={{ color: soft }}>{`${message}\n${movePin} ›`}</Text>
                </Pressable>
              </View>
              <AreaArtwork />
            </View>
          </View>
          <ZigzagEdge width={width} />
        </View>

        {offer ? (
          <Pressable accessibilityRole="button" onPress={acceptOffer} className="mx-4 mt-3 min-h-14 flex-row items-center gap-3 rounded-2xl bg-ink px-4 py-3">
            <AppIcon icon={Location01Icon} size={20} color="#A8D93A" strokeWidth={2} />
            <View className="min-w-0 flex-1">
              <Text className="text-[14px] font-bold text-white">{offerTitle}</Text>
              <Text numberOfLines={1} className="text-[12px] text-white/70">{readablePlace(offer.addressLabel)}</Text>
            </View>
            <Text className="text-[14px] font-bold text-white">{offerAction}</Text>
          </Pressable>
        ) : (
          <Pressable accessibilityRole="button" accessibilityState={{ busy: locating }} disabled={locating} onPress={findMe}
            className="mx-4 mt-3 min-h-12 flex-row items-center justify-center gap-2 rounded-2xl border border-black/10">
            {locating ? <ActivityIndicator size="small" color={colors.ink} /> : <AppIcon icon={Location01Icon} size={18} color={colors.ink} strokeWidth={2} />}
            <Text className="text-[14px] font-semibold text-ink">{locating ? locatingLabel : liveButton}</Text>
          </Pressable>
        )}

        <CategorySections onPressCategory={explainOrdering} />
      </ScrollView>

      <View className="absolute left-0 right-0 border-t border-black/5 bg-white px-5 pt-3" style={{ bottom: 0, paddingBottom: insets.bottom + 12 }}>
        <Pressable
          onPress={requestArea}
          disabled={voted || submitting}
          accessibilityRole="button"
          accessibilityState={{ disabled: voted || submitting }}
          className={`min-h-14 flex-row items-center justify-center gap-2.5 rounded-full px-6 ${voted ? 'bg-ink/60' : 'bg-ink'}`}
        >
          {submitting ? <ActivityIndicator size="small" color="#FFFFFF" />
            : <AppIcon icon={voted ? CheckmarkCircle02Icon : ThumbsUpIcon} size={19} color="#FFFFFF" />}
          <Text className="shrink text-center text-[15px] font-semibold text-white">
            {voted ? sentLabel : buttonLabel}
          </Text>
        </Pressable>
        {notifiedSpot === spot ? <Text className="pt-2 text-center text-[12px] text-ink/60">{notifyNote}</Text> : null}
      </View>
    </View>
  );
}
