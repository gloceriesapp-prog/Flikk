import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { View } from 'react-native';
import { APP_FONT } from '../../../theme/fonts';
import type { OrderSummary } from '../data';

// Same type scale as Bill details: 15 px grey label on the left, the value
// on the right.
function Detail({ label, value }: { label: string; value: string }) {
  useLanguageRender();
  return (
    <View className="flex-row items-start justify-between gap-4">
      <Text className="text-[15px] font-medium text-[#737579]">{label}</Text>
      <Text selectable className="min-w-0 flex-1 text-right text-[15px] leading-[21px] text-[#505257]" style={{ fontFamily: APP_FONT.semibold }}>{value}</Text>
    </View>
  );
}

export function OrderSummaryDetailsCard({ summary }: { summary: OrderSummary }) {
  useLanguageRender();
  const date = new Date(summary.placedAt);
  const dateLabel = Number.isFinite(date.getTime())
    ? date.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
    : 'Not available';
  return (
    <View className="gap-4 rounded-3xl bg-white px-5 py-5">
      <Text accessibilityRole="header" className="text-[16px] font-semibold text-ink">{translateUI("ui.f7f1ee7d515fa8c6", undefined, "Order details")}</Text>
      <View className="gap-3">
        <Detail label={summary.orderNumbers.length > 1 ? translateUI("ui.3f7147c7a1c83d2e", undefined, "Order IDs") : translateUI("ui.d89d8487ce8223d1", undefined, "Order ID")} value={summary.orderNumbers.join('\n')} />
        <Detail label={translateUI("ui.7048f38b33f135df", undefined, "Payment")} value={summary.paymentLabel} />
        <Detail label={translateUI("ui.bef9707be900fb31", undefined, "Placed on")} value={dateLabel} />
      </View>
    </View>
  );
}
