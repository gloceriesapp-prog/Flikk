import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { View } from 'react-native';
import type { TripCancellation, TripRefund } from '../../../api/trips';

const REFUND_LABELS: Record<TripRefund['status'], string> = {
  queued: 'Queued', processing: 'Processing', completed: 'Refunded', failed: 'Needs support',
  manual_required: 'Refund being processed by our team',
};

interface Props {
  result?: TripCancellation;
  refund?: TripRefund | null;
}

export function TripCancellationResult({ result, refund }: Props) {
  useLanguageRender();
  if (!result && !refund) return null;
  const currentRefund = refund ?? result?.refund;
  const refundText = currentRefund
    ? `Combined refund ₹${currentRefund.amount.toFixed(2)} · ${REFUND_LABELS[currentRefund.status]}`
    : result?.outcome === 'blocked' ? 'No new refund was requested.' : 'No payment to refund.';

  return (
    <View className="w-full rounded-3xl bg-white p-5" accessibilityLiveRegion="polite">
      <Text className="text-[16px] font-bold text-black">
        {result?.outcome === 'blocked' ? translateUI("ui.c688cdc5fe8904c8", undefined, "Cancellation not completed") : result ? translateUI("ui.a503b277e79d2219", undefined, "Cancellation & refund") : translateUI("ui.6b37bd35081fcbc6", undefined, "Refund")}
      </Text>
      {currentRefund ? (
        <Text className="mt-2 text-[12px] text-gray-500">
          {translateUI("ui.050773ab11d2f27f", undefined, "These shops share one payment and one combined refund.")}</Text>
      ) : null}
      {result?.shops.map((shop) => (
        <View key={shop.order_id} className="mt-3">
          <Text className="text-[14px] font-semibold text-black">{shop.store_name}</Text>
          <Text className="mt-1 text-[13px] text-gray-600">
            {shop.outcome === 'cancelled' ? translateUI("ui.d353a99eb4556847", undefined, "Cancelled")
              : shop.outcome === 'blocked' ? translateUI("ui.05995391be6a2114", {value1: shop.status.replace(/_/g, ' ')}, "Cannot cancel — {value1}")
                : translateUI("ui.ec4695a7aa43d385", undefined, "Kept active because another shop order cannot be cancelled")}
          </Text>
          {shop.outcome === 'cancelled' && !currentRefund && shop.refund_status && shop.refund_status !== 'none' ? (
            <Text className="mt-1 text-[12px] text-gray-600">
              {translateUI("ui.5e60331cd53980cc", undefined, "Shop refund: ")}{shop.refund_status === 'failed' ? translateUI("ui.4ed86c9d9dc21b9a", undefined, "Needs support") : shop.refund_status === 'manual_required' ? translateUI("ui.8c3b4308f78b1ef6", undefined, "Refund being processed by our team") : shop.refund_status}
            </Text>
          ) : null}
        </View>
      ))}
      <Text className="mt-4 text-[13px] font-semibold text-gray-700">{refundText}</Text>
      {currentRefund && currentRefund.refunded_amount > 0 && currentRefund.status !== 'completed' ? (
        <Text className="mt-1 text-xs text-gray-500">
          ₹{currentRefund.refunded_amount.toFixed(2)} {translateUI("ui.e3e505f876761a68", undefined, " confirmed refunded so far")}</Text>
      ) : null}
    </View>
  );
}
