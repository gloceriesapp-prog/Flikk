import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { View } from 'react-native';
import { RupeePrice } from '../../../components/RupeePrice';
import { IconlyReceipt } from '../../../components/icons/IconlyReceipt';
import { APP_FONT } from '../../../theme/fonts';
import type { OrderSummary } from '../data';
import { OrderSummaryBillRow } from './OrderSummaryBillRow';

// Laid out like the cart's Bill details card, so the receipt reads the same
// way the customer saw it before paying.
export function OrderSummaryBillCard({ summary }: { summary: OrderSummary }) {
  useLanguageRender();
  return (
    <View className="gap-4 rounded-3xl bg-white px-5 py-5">
      <View className="flex-row items-center gap-2">
        <IconlyReceipt size={20} color="#101C10" />
        <Text accessibilityRole="header" className="text-[16px] font-semibold text-ink">{translateUI("ui.e6b3572e3ff7d479", undefined, "Bill details")}</Text>
      </View>
      <View className="gap-3">
        <OrderSummaryBillRow label={translateUI("ui.70c803752ac236f1", undefined, "Total MRP")} value={summary.totalMrp ?? 'Not recorded'} />
        <OrderSummaryBillRow label={translateUI("ui.d1659e88f53633d6", undefined, "Our discount")} value={summary.productDiscount ?? 'Not recorded'} discount={summary.productDiscount !== null} />
        <OrderSummaryBillRow label={translateUI("ui.d553c925556436d1", undefined, "Our price")} value={summary.ourPrice} />
        {summary.discount > 0 && <OrderSummaryBillRow label={translateUI("ui.40a91b6b4c31d675", undefined, "Coupon discount")} value={summary.discount} discount />}
      </View>
      <View className="gap-3 border-t border-gray-100 pt-4">
        <OrderSummaryBillRow label={translateUI("ui.f6a71f682e999a0a", undefined, "Item total")} value={summary.itemTotal} />
        <OrderSummaryBillRow label={translateUI("ui.43131a04c8e423c3", undefined, "Delivery fee")} value={summary.deliveryFee} showFree />
        <OrderSummaryBillRow label={translateUI("ui.62079a335df06ab3", undefined, "Handling fee")} value={summary.handlingFee} showFree />
        {summary.tipAmount > 0 && <OrderSummaryBillRow label={translateUI("ui.858a2eb289f14ac1", undefined, "Tip for your rider")} value={summary.tipAmount} />}
      </View>
      <View className="flex-row items-center justify-between gap-3 border-t border-gray-100 pt-4">
        <Text className="flex-1 text-[16px] font-semibold text-black">{translateUI("ui.20f3f9a87a9f694b", undefined, "Grand Total")}</Text>
        <RupeePrice amount={summary.total.toFixed(2)} size={18} style={{ fontFamily: APP_FONT.semibold }} color="#000000" />
      </View>
    </View>
  );
}
