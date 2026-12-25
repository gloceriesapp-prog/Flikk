import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { Pressable, View } from 'react-native';
import type { CheckoutQuote } from '../../../api/checkout';
import type { DeliverySettings } from '../../../api/deliverySettings';
import type { CartItem } from '../../../store/useCartStore';
import { RupeePrice } from '../../../components/RupeePrice';
import { BillDetailsCard } from './BillDetailsCard';
import { estimateCartBill } from '../quote/billEstimate';

interface Props { quote?: CheckoutQuote; items: CartItem[]; settings?: DeliverySettings; tip: number; refreshing: boolean; onRetry?: () => void; onEditTip?: () => void; welcomeHint?: (subtotal: number) => { reward: string; note: string } | null }
export function CartBillPreview({ quote, items, settings, tip, refreshing, onRetry, onEditTip, welcomeHint }: Props) {
  useLanguageRender();
  const subtotal = items.every(item => Number.isFinite(item.price) && item.price >= 0 && Number.isInteger(item.quantity) && item.quantity > 0)
    ? items.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2) : null;
  const bill = quote?.bill ?? estimateCartBill(items, settings, tip);
  return <View className="gap-2">
    {bill ? <BillDetailsCard welcomeHint={welcomeHint?.(bill.itemTotal)} quote={{ bill, welcome: quote?.welcome }} onEditTip={onEditTip} itemCount={items.reduce((sum, item) => sum + item.quantity, 0)} /> : (
      <View className="gap-3 rounded-3xl bg-white px-5 py-5">
        <Text className="text-[18px] leading-6 font-bold text-[#1B2027]">{translateUI("cart.bill.heading", undefined, "Order breakdown")}</Text>
        <View className="flex-row justify-between"><Text className="text-[15px] text-[#737579]">{translateUI("cart.bill.subtotal", undefined, "Item subtotal")}</Text>{subtotal == null ? <Text className="text-[13px] text-[#737579]">{translateUI("ui.4237b3b44dd9a860", undefined, "To be confirmed")}</Text> : <RupeePrice amount={subtotal} size={14} color="#505257" />}</View>
        {['Delivery fee', 'Handling fee'].map(label => <View key={label} className="flex-row justify-between"><Text className="text-[15px] text-[#737579]">{label}</Text><Text className="text-[13px] text-[#737579]">{translateUI("ui.4237b3b44dd9a860", undefined, "To be confirmed")}</Text></View>)}
      </View>
    )}
    {!quote && <Text className="px-2 text-[12px] text-ink/65">{translateUI("ui.02d2e6fb0a43be68", undefined, "Estimated bill. Current prices, offers and delivery fees will be confirmed before payment.")}</Text>}
    {quote && refreshing && <Text className="px-2 text-[12px] text-ink/65">{translateUI("ui.21146f48f168b3b5", undefined, "Refreshing prices and availability…")}</Text>}
    {quote && onRetry && !refreshing && <Text className="px-2 text-[12px] text-ink/65">{translateUI("ui.1e72d68626d1017a", undefined, "Last checked bill. Refresh before payment to confirm current prices.")}</Text>}
    {onRetry && <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.9e935d64ffd7849c", undefined, "Refresh cart bill")} onPress={onRetry} className="px-2 py-1"><Text className="text-[13px] font-semibold text-[#155DFC]">{translateUI("ui.e38b39e9eaeb7820", undefined, "Refresh bill")}</Text></Pressable>}
  </View>;
}
