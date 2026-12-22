import { View } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI } from '../../../features/language/translate';
import type { OrderSummary } from '../data';

export function ReceiptSellerDetails({ sellers }: { sellers: OrderSummary['sellers'] }) {
  if (!sellers?.length) return null;
  return <View className="gap-4 rounded-3xl bg-white p-5">
    {sellers.map((seller, index) => <View key={`${seller.orderNumber}:${index}`} className="gap-1.5">
      <Text className="text-[15px] font-semibold text-ink">{translateUI('receipt.soldBy', { value1: seller.name }, 'Sold by {value1}')}</Text>
      <Text className="text-[13px] text-ink/65">{seller.orderNumber}</Text>
      {seller.address ? <Text className="text-[13px] text-ink/65">{seller.address}</Text> : null}
      {seller.fssaiNumber ? <Text className="text-[13px] text-ink/65">FSSAI: {seller.fssaiNumber}</Text> : null}
      {seller.gstin ? <Text className="text-[13px] text-ink/65">GSTIN: {seller.gstin}</Text> : null}
      {!seller.historical && <Text className="text-[12px] text-ink/50">{translateUI('receipt.legacySeller', undefined, 'Historical seller registration details are unavailable for this order.')}</Text>}
    </View>)}
    <Text className="text-[12px] leading-5 text-ink/55">{translateUI('receipt.taxInvoice', undefined, 'This is your order receipt. Where GST applies, request the seller’s tax invoice through Help on this order. No tax breakdown is estimated or invented here.')}</Text>
  </View>;
}
