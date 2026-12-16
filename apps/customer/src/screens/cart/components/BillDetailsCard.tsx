import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { RupeePrice } from '../../../components/RupeePrice';
import { IconlyClose } from '../../../components/icons/IconlyClose';
import { IconlyReceipt } from '../../../components/icons/IconlyReceipt';
import type { CheckoutQuote } from '../../../api/checkout';
import { originalBillTotal } from '../quote/billComparison';
import { APP_FONT } from '../../../theme/fonts';

interface Props { quote: Pick<CheckoutQuote, 'bill'>; itemCount: number }

const PRICE_STYLE = { fontFamily: APP_FONT.semibold };
const ORIGINAL_PRICE_STYLE = { fontFamily: APP_FONT.medium };
const formatAmount = (amount: number) => amount.toFixed(2);

// Why each fee exists, shown when its dotted label is tapped.
const FEE_INFO = {
  delivery: {
    get title() { return translateUI("ui.43131a04c8e423c3", undefined, "Delivery fee"); },
    get message() { return translateUI("ui.b82e6f9bbf1bba13", undefined, "Your small delivery fee helps a hardworking person take care of their family and bring a smile to their home. ❤️"); },
  },
  handling: {
    get title() { return translateUI("ui.62079a335df06ab3", undefined, "Handling fee"); },
    get message() { return translateUI("ui.9362caacac7b5b81", undefined, "Helping us take care of every order, from packing to delivery. ❤️"); },
  },
} as const;
type FeeKey = keyof typeof FEE_INFO;

// A dotted underline under a tappable label. textDecorationStyle 'dotted' is
// iOS-only, and a one-sided dashed border doesn't draw on Android, so this
// clips a dashed box down to its bottom edge.
function DottedUnderline() {
  useLanguageRender();
  return (
    <View style={{ height: 1, overflow: 'hidden' }}>
      <View style={{ height: 2, borderWidth: 1, borderColor: '#9CA3AF', borderStyle: 'dashed' }} />
    </View>
  );
}

function BillRow({ label, amount, originalAmount, discount = false, showFree = false, onInfo }: {
  label: string; amount: number; originalAmount?: number; discount?: boolean; showFree?: boolean; onInfo?: () => void;
}) {
  useLanguageRender();
  const labelText = <Text className="text-[15px] font-medium text-[#737579]">{label}</Text>;
  return (
    <View className="flex-row items-center justify-between gap-3">
      <View className="flex-1 items-start">
        {onInfo ? (
          <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.19b5b0f3b6e85486", {value1: label.toLowerCase()}, "What is the {value1}?")} onPress={onInfo} hitSlop={8} className="gap-[3px]">
            {labelText}
            <DottedUnderline />
          </Pressable>
        ) : labelText}
      </View>
      <View className="flex-row items-center gap-1.5">
        {originalAmount !== undefined && originalAmount > amount && (
          <RupeePrice amount={formatAmount(originalAmount)} size={14} strike
            style={ORIGINAL_PRICE_STYLE} color="#85878B" />
        )}
        {showFree && amount === 0 ? (
          <Text className="text-[14px] text-success" style={PRICE_STYLE}>{translateUI("ui.19f1fa5ec989d121", undefined, "FREE")}</Text>
        ) : (
          <RupeePrice amount={formatAmount(amount)} size={14} prefix={discount ? '-' : undefined}
            style={PRICE_STYLE} color={discount ? '#2E9E77' : '#505257'} />
        )}
      </View>
    </View>
  );
}

function FeeInfoDialog({ fee, onClose }: { fee: FeeKey | null; onClose: () => void }) {
  useLanguageRender();
  const info = fee ? FEE_INFO[fee] : null;
  return (
    <Modal visible={info != null} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable accessibilityLabel={translateUI("ui.7d9eb7acb13e2462", undefined, "Close")} onPress={onClose} className="flex-1 items-center justify-center bg-black/40 px-8">
        {/* Taps inside the card don't close it. */}
        <Pressable onPress={() => {}} className="w-full rounded-3xl bg-white px-6 pb-6 pt-6">
          <Text className="pr-8 text-[17px] font-semibold text-ink">{info?.title}</Text>
          <Text className="mt-2 text-[14px] leading-[21px] text-ink/70">{info?.message}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.7d9eb7acb13e2462", undefined, "Close")} onPress={onClose} hitSlop={10}
            className="absolute right-4 top-4 h-8 w-8 items-center justify-center">
            <IconlyClose size={22} color="#101C10" />
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// The payable amount always comes from the server. The comparison total
// only summarizes the original prices already shown in the bill rows.
export function BillDetailsCard({ quote }: Props) {
  useLanguageRender();
  const bill = quote.bill;
  const originalTotal = originalBillTotal(bill);
  const [openFee, setOpenFee] = useState<FeeKey | null>(null);
  return (
    <View className="gap-4 rounded-3xl bg-white px-5 py-5">
      <View className="flex-row items-center gap-2">
        <IconlyReceipt size={20} color="#101C10" />
        <Text className="text-[16px] font-semibold text-ink">{translateUI("ui.e6b3572e3ff7d479", undefined, "Bill details")}</Text>
      </View>
      <View className="gap-3">
        <BillRow label={translateUI("ui.0dc458c519d3294e", undefined, "Item Total")} amount={bill.itemTotal} originalAmount={bill.originalItemTotal} />
        <BillRow label={translateUI("ui.43131a04c8e423c3", undefined, "Delivery fee")} amount={bill.deliveryFee} originalAmount={bill.originalBaseDeliveryFee === undefined ? undefined : bill.originalBaseDeliveryFee + bill.additionalShopFee} showFree={bill.deliveryFeeShowFree ?? true} onInfo={() => setOpenFee('delivery')} />

        <BillRow label={translateUI("ui.62079a335df06ab3", undefined, "Handling fee")} amount={bill.handlingFee} originalAmount={bill.originalHandlingFee} showFree={bill.handlingFeeShowFree ?? true} onInfo={() => setOpenFee('handling')} />
        {bill.discountAmount > 0 && <BillRow label={translateUI("ui.40a91b6b4c31d675", undefined, "Coupon discount")} amount={bill.discountAmount} discount />}
        {(bill.tipAmount ?? 0) > 0 && <BillRow label={translateUI("ui.858a2eb289f14ac1", undefined, "Tip for your rider")} amount={bill.tipAmount!} />}
      </View>
      <View className="flex-row items-center justify-between border-t border-gray-100 pt-4">
        <Text className="text-[16px] font-semibold text-black">{translateUI("ui.8833ce52c9e9c033", undefined, "To Pay")}</Text>
        <View className="flex-row items-center gap-2">
          {originalTotal !== undefined && <RupeePrice amount={formatAmount(originalTotal)} size={15} strike
            style={ORIGINAL_PRICE_STYLE} color="#85878B" />}
          <RupeePrice amount={formatAmount(bill.total)} size={18} style={PRICE_STYLE} color="#000000" />
        </View>
      </View>
      <FeeInfoDialog fee={openFee} onClose={() => setOpenFee(null)} />
    </View>
  );
}
