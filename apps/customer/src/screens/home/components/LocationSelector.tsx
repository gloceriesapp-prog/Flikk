import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { useHeaderDeliveryStatus } from './headerDeliveryStatus';
import { DeliveryHeading } from './DeliveryHeading';
import { ScheduleHeading } from '../app-tiles/views/preorder/ScheduleHeading';
import { useAppTileStore } from '../app-tiles/useAppTileStore';
import { useVerticalConfig, useVerticalsStore } from '../app-tiles/useVerticals';
import { isVerticalOpen } from '../../../../../../packages/home-content/verticals.js';
import { formatIstMinute } from '../../../utils/operatingHours';
import { useDeliveryWindow } from '../../../api/deliverySettings';
import { useRoute } from '@react-navigation/native';
import { useHeaderDeliveryScope, headerDeliveryCategories } from '../top-header/headerDeliveryScope';
import { useHomeModeStore } from '../mode-switch/useHomeModeStore';
// Reads the saved delivery address from useLocationStore (see
// src/screens/location/) and lets the user tap through to change it via the
// same LocationSearch screen used during onboarding. Two-line text stack —
// a small icon + "Delivering to" muted above the bold address + chevron.
// "Delivering to" reads clearer than the old "Deliver now" (which sat right
// above an address and read like a leftover CTA, not a label for what's
// below it). Shows the full reverse-geocoded line (addressLabel — same
// value LocationSearchScreen/geocoding.ts already resolve, just wasn't
// being displayed here before), same "Home - 123, Block A, Sector 5..."
// one-line-truncated pattern Blinkit/Instamart use in their own header —
// city alone doesn't tell a returning user *which* saved address is
// active when they have more than one in the same city.
//
// Dark text/icon — HomeHeader's background is a light pastel fill now
// (#E8E7FF), not the earlier dark gradient; the chevron was still hardcoded
// white from that era and read as invisible against the light bg.
//
// isClosed (10:30 PM–6:00 AM IST, utils/operatingHours.ts) swaps both
// lines: a clear Store closed heading followed by the configured next
// opening time. Today/tomorrow is computed in IST, including midnight.
// Location is still tappable/changeable underneath either way — this is
// just what the header SAYS while closed.

import { ChevronDownIcon } from '@hugeicons/core-free-icons';
import { Pressable, View } from 'react-native';
import { AppIcon } from '../../../components/AppIcon';
import { useReopenLabel } from '../../../utils/useOperatingHours';
import { useLocationStore } from '../../../store/useLocationStore';
import { displayAddressLabel } from '../../../location/geocoding';
import { LocationDistancePill } from './LocationDistancePill';

interface Props {
  onPress: () => void;
  isClosed?: boolean;
  // 'all' tab = light pastel header → dark text/icons; every other tab is a
  // dark gradient → white text/icons (top-header/AppTopHeader.tsx's own note).
  light?: boolean;
}

export function LocationSelector({ onPress, isClosed = false, light = false }: Props) {
  useLanguageRender();
  const status = useHeaderDeliveryStatus();
  const highDemand = status === 'high_demand' || status === 'rain_and_demand';
  const rain = status === 'rain' || status === 'rain_and_demand';
  const route = useRoute();
  const meat = useHeaderDeliveryScope(state => state.meat);
  const udupi = useHomeModeStore(state => state.mode === 'udupi');
  const estimate = useDeliveryWindow(headerDeliveryCategories(route.name, meat, udupi));
  const tile = useAppTileStore(state => state.selected);
  const activeVertical = useVerticalConfig(tile);
  const platformHours = useVerticalsStore(state => state.platformHours);
  const onHome = route.name === 'Home';
  const verticalClosed = onHome && !isClosed && activeVertical.hours !== null && !isVerticalOpen(activeVertical, platformHours);
  const scheduled = onHome && activeVertical.sla.mode === 'slot';
  const badgeSla = onHome && activeVertical.sla.mode === 'badge' && activeVertical.sla.statusText ? activeVertical.sla : null;
  const reopen = useReopenLabel();
  const location = useLocationStore((s) => s.location);
  const label = (location?.addressLabel && displayAddressLabel(location.addressLabel)) || location?.city || 'Set your location';

  // On the light pastel 'all' header, text/icons are near-black; on every
  // dark-gradient tab they stay white.
  const primaryText = light ? 'text-black' : 'text-white';
  const iconColor = light ? '#101C10' : '#FFFFFF';
  const closedTitle = isClosed || verticalClosed;

  return (
    <View className="w-full">
      <Pressable onPress={onPress} className="w-full">
        {closedTitle ? <Text accessibilityRole="header" className={`text-[22px] leading-[28px] font-extrabold ${primaryText}`}>
          {verticalClosed ? translateUI("home.vertical.closedTitle", { value1: activeVertical.shortLabel }, "{value1} closed") : translateUI("home.closed.title", undefined, "Store closed")}
        </Text> : scheduled ? <ScheduleHeading light={light} /> : badgeSla ? <View className="flex-row items-center gap-2">
          <Text accessibilityRole="header" className={`text-[22px] leading-[28px] font-extrabold ${primaryText}`}>
            {translateUI("home.vertical.slaLabel", undefined, badgeSla.label ?? activeVertical.shortLabel)}
          </Text>
          <View className="rounded-full px-2.5 py-0.5" style={{ backgroundColor: light ? '#101C10' : 'rgba(255,255,255,0.22)' }}>
            <Text className="text-[11px] font-bold text-white">{translateUI("home.vertical.slaStatus", undefined, badgeSla.statusText!)}</Text>
          </View>
        </View> : <DeliveryHeading minutes={estimate.min} maxMinutes={estimate.max} light={light} highDemand={highDemand} rainNearby={rain} status={status} />}
        <View className="flex-row items-center gap-0.5">
          <Text className={closedTitle
            ? `mt-0.5 shrink text-[14px] leading-[20px] font-medium ${light ? 'text-black/70' : 'text-white/80'}`
            : `shrink text-lg font-semibold ${primaryText}`} numberOfLines={1}>
            {verticalClosed && activeVertical.hours
              ? translateUI("home.vertical.opensAt", { time: formatIstMinute(activeVertical.hours.opensMinute) }, "Opens at {time}")
              : isClosed ? (reopen.day === 'today'
                ? translateUI("home.closed.opensToday", { time: reopen.time }, "Opens today at {time}")
                : translateUI("home.closed.opensTomorrow", { time: reopen.time }, "Opens tomorrow at {time}")) : label}
          </Text>
          {!closedTitle && <AppIcon icon={ChevronDownIcon} size={16} color={iconColor} strokeWidth={2.2} />}
        </View>
      </Pressable>
      {onHome && !closedTitle && !scheduled && <LocationDistancePill onPress={onPress} light={light} />}
    </View>
  );
}
