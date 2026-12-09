import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
// Show the delivery partner during tracking and in completed order details.
import { Call02Icon } from '@hugeicons/core-free-icons';
import { Alert, Linking, Pressable, View } from 'react-native';
import type { ApiOrder } from '../../../api/orders';
import { AppIcon } from '../../../components/AppIcon';
import { AppImage as Image } from '../../../components/AppImage';
import { colors } from '../../../theme/tokens';

interface Props {
  order: ApiOrder;
}

// Fixed generic rider avatar — deliberately NOT the rider's real photo:
// riders.photo_url is an unvalidated path in the private rider-documents
// bucket (also holds Aadhaar/DL scans), so it's never surfaced to customers.
// Same image for every assigned rider; the real identity is the name below.
// The rider's number is never shown: Call hands it straight to the dialer.
// No rider rating source exists either, so the card shows no rating.
export const RIDER_AVATAR =
  'https://images.gloceries.com/appsui/rider-profile.png';

export function riderDialNumber(phone: string | undefined): string | null {
  const compact = phone?.replace(/[\s()-]/g, '') ?? '';
  // Rider records can contain the older local or country-prefixed formats.
  if (/^\d{10}$/.test(compact)) return `+91${compact}`;
  if (/^91\d{10}$/.test(compact)) return `+${compact}`;
  return /^\+[1-9]\d{6,14}$/.test(compact) ? compact : null;
}

export function DeliveryRiderCard({ order }: Props) {
  useLanguageRender();
  const rider = order.riders;
  const delivered = order.status === 'delivered';
  if (!delivered && !['placed', 'packed', 'out_for_delivery'].includes(order.status)) return null;

  const hasArrived = order.status === 'out_for_delivery' && !!order.rider_arrived_at;
  const dialNumber = riderDialNumber(rider?.phone);

  function callRider() {
    if (!dialNumber) return;
    void Linking.openURL(`tel:${dialNumber}`).catch(() => {
      Alert.alert('Couldn’t open the dialer', 'You can dial the rider’s number from your Phone app.');
    });
  }

  return (
    <View className="w-full rounded-3xl bg-white p-5">
      <Text className="text-[14.5px] font-medium leading-6 text-ink/90">
        {delivered
          ? (rider ? translateUI("ui.cd8e858e41dbd86d", undefined, "Delivered by") : translateUI("ui.cb946ef0d3797abd", undefined, "Delivery partner"))
          : rider
            ? hasArrived
              ? translateUI("ui.30ffdf11ac3dcb22", {value1: rider.name}, "{value1} has reached your location.")
              : order.status === 'out_for_delivery'
                ? translateUI("ui.a4d19b572510dbed", {value1: rider.name}, "{value1} is on the way with your order.")
                : order.status === 'packed'
                  ? translateUI("ui.3d80649c99f6c0d0", {value1: rider.name}, "{value1} will pick up your order shortly.")
                  : translateUI("ui.b6f2629316b79bcc", {value1: rider.name}, "{value1} will pick up your order once it’s packed.")
            : translateUI("ui.e4da369ce47cf707", undefined, "Your delivery partner will show here once assigned.")}
      </Text>

      <View className="mt-4 flex-row items-center gap-3">
        <Image
          source={{ uri: RIDER_AVATAR }}
          style={{
            height: 44,
            width: 44,
            borderRadius: 22,
          }}
          contentFit="cover"
          className="bg-gray-200"
        />

        <View className="min-w-0 flex-1">
          <Text numberOfLines={2} className="text-[14px] font-semibold text-ink">
            {rider?.name ?? 'Your delivery partner'}
          </Text>
          <Text className="mt-0.5 text-[12.5px] font-medium text-ink/60">
            {rider
              ? translateUI("ui.4040b7c06c4e8773", {value1: rider.deliveries.toLocaleString('en-IN'), value2: rider.deliveries === 1 ? 'delivery' : 'deliveries'}, "{value1} {value2}")
              : delivered ? translateUI("ui.282f7260ad271c3b", undefined, "Rider details unavailable") : translateUI("ui.821e16e7534d94b3", undefined, "Rider assignment pending")}
          </Text>
        </View>

        {rider && !delivered ? (
          <Pressable
            onPress={callRider}
            disabled={!dialNumber}
            accessibilityRole="button"
            accessibilityLabel={translateUI("ui.f4bb3f637caef757", undefined, "Call rider")}
            accessibilityState={{ disabled: !dialNumber }}
            className={`min-h-11 shrink-0 flex-row items-center justify-center gap-1.5 rounded-2xl bg-gray-100 px-4 py-2 active:opacity-70 ${dialNumber ? '' : 'opacity-50'}`}
          >
            <AppIcon icon={Call02Icon} size={15} color={colors.ink} />
            <Text className="text-[13px] font-semibold text-ink">{translateUI("ui.d6e645b7d2b2da64", undefined, "Call")}</Text>
          </Pressable>
        ) : null}
      </View>

      {order.status === 'out_for_delivery' && order.delivery_otp ? (
        <View className="mt-4 flex-row flex-wrap items-center justify-between gap-3 rounded-2xl bg-gray-100 px-4 py-3">
          <View className="min-w-[112px] flex-1">
            <Text className="text-xs font-semibold uppercase tracking-wide text-ink/75">{translateUI("ui.a53043d02cad5bc4", undefined, "Delivery code")}</Text>
            <Text className="mt-0.5 text-[13px] font-medium leading-5 text-ink/60">{translateUI("ui.01fc64beab7eb656", undefined, "Share with your rider at the door")}</Text>
          </View>
          <Text
            accessibilityLabel={translateUI("ui.b584582afce97995", {value1: order.delivery_otp.split('').join(' ')}, "Delivery code, {value1}")}
            className="shrink-0 text-[26px] font-bold tabular-nums tracking-[5px] text-ink"
          >
            {order.delivery_otp}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
