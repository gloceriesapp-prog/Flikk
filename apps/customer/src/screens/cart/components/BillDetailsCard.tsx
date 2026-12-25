import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy, translateUI, useLanguageRender } from '../../../features/language/translate';
import { RupeePrice } from '../../../components/RupeePrice';
import type { CheckoutQuote } from '../../../api/checkout';
import { rewardTitle } from '../../../features/welcome-offer/messages';
import { originalBillTotal } from '../quote/billComparison';
import { APP_FONT } from '../../../theme/fonts';
import { BillFeeTooltip, type BillFeeExplanation, type FeeAnchor } from './BillFeeTooltip';

interface Props { quote: Pick<CheckoutQuote, 'bill' | 'welcome'>; itemCount: number; onEditTip?: () => void; welcomeHint?: { reward: string; note: string } | null }
const formatAmount = (amount: number) => amount.toFixed(2);
const PRICE_STYLE = { fontFamily: APP_FONT.semibold };
const ORIGINAL_PRICE_STYLE = { fontFamily: APP_FONT.regular };

function Divider() { return <View style={styles.dividerClip}><View style={styles.divider} /></View>; }
function BillRow({ label, amount, originalAmount, discount = false, showFree = false, onInfo }: {
  label: string; amount: number; originalAmount?: number; discount?: boolean; showFree?: boolean; onInfo?: (anchor: FeeAnchor) => void;
}) {
  const labelRef = useRef<View>(null);
  return <View style={styles.row}>
    <View style={styles.labelColumn}>
      {onInfo ? <Pressable ref={labelRef} accessibilityRole="button" accessibilityLabel={`What is the ${label.toLowerCase()}?`}
        hitSlop={8} onPress={() => labelRef.current?.measureInWindow((x, y, width, height) => onInfo({ x, y, width, height }))}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.underlineClip}><View style={styles.underline} /></View>
      </Pressable> : <Text style={styles.label}>{label}</Text>}
    </View>
    <View style={styles.prices}>
      {originalAmount !== undefined && originalAmount > amount && <RupeePrice amount={formatAmount(originalAmount)} size={14} strike style={ORIGINAL_PRICE_STYLE} color="#85878B" />}
      {showFree && amount === 0 ? <Text style={styles.free}>{translateCopy('FREE')}</Text>
        : <RupeePrice amount={formatAmount(amount)} size={15} prefix={discount ? '-' : undefined} style={PRICE_STYLE} color={discount ? '#2E9E77' : '#42464D'} />}
    </View>
  </View>;
}

// Charged amounts, comparisons, discounts and optional tips come from the
// supplied bill. Styling and fee help never recalculate the payable total.
export function BillDetailsCard({ quote, onEditTip, welcomeHint }: Props) {
  useLanguageRender();
  const bill = quote.bill;
  const originalTotal = originalBillTotal(bill);
  const welcomeStep = quote.welcome?.applied === 'welcome' ? quote.welcome.current : null;
  const [explanation, setExplanation] = useState<BillFeeExplanation | null>(null);
  const deliveryLabel = translateUI('ui.43131a04c8e423c3', undefined, 'Delivery fee');
  const handlingLabel = translateUI('ui.62079a335df06ab3', undefined, 'Handling fee');
  return <View style={styles.card}>
    <Text accessibilityRole="header" style={styles.heading}>{translateUI('cart.bill.heading', undefined, 'Order breakdown')}</Text>
    <View style={styles.itemRows}>
      <BillRow label={translateUI('cart.bill.subtotal', undefined, 'Item subtotal')} amount={bill.itemTotal} originalAmount={bill.originalItemTotal} />
      <BillRow label={handlingLabel} amount={bill.handlingFee} originalAmount={bill.originalHandlingFee} showFree={bill.handlingFeeShowFree ?? true}
        onInfo={anchor => setExplanation({ title: handlingLabel, message: translateCopy('This fee helps cover packing and handling your order. The amount shown is included in your total.'), anchor })} />
      {/* Free delivery shows its saving on the delivery row; a gift is a ₹0 line. */}
      {welcomeStep ? <BillRow label={translateUI('welcomeOffer.bill.line', { reward: rewardTitle(welcomeStep) }, 'Welcome offer: {reward}')} amount={bill.discountAmount} discount showFree />
        : bill.discountAmount > 0 && <BillRow label={translateCopy('Coupon discount')} amount={bill.discountAmount} discount />}
      {welcomeHint ? <View testID="bill-welcome-hint" accessible>
        <Text style={styles.label}>{translateUI('welcomeOffer.bill.line', { reward: welcomeHint.reward }, 'Welcome offer: {reward}')}</Text>
        <Text style={[styles.free, { fontSize: 12 }]}>{welcomeHint.note}</Text>
      </View> : null}
    </View>
    {((bill.tipAmount ?? 0) > 0 || onEditTip) && <>
      <Divider />
      <View style={styles.tipRow}>
        {(bill.tipAmount ?? 0) > 0 ? <View style={styles.tipAmount}><BillRow label={translateCopy('Tip for your rider')} amount={bill.tipAmount!} /></View>
          : <Text style={[styles.label, styles.labelColumn]}>{translateCopy('Tip for your rider')}</Text>}
        {onEditTip && <Pressable accessibilityRole="button" accessibilityLabel={translateCopy((bill.tipAmount ?? 0) > 0 ? 'Change rider tip' : 'Add a tip')} onPress={onEditTip} hitSlop={8}>
          <Text style={styles.link}>{translateCopy((bill.tipAmount ?? 0) > 0 ? 'Change' : 'Add a tip')}</Text>
        </Pressable>}
      </View>
    </>}
    <Divider />
    <BillRow label={deliveryLabel} amount={bill.deliveryFee}
      originalAmount={bill.originalBaseDeliveryFee === undefined ? undefined : bill.originalBaseDeliveryFee + bill.additionalShopFee}
      showFree={bill.deliveryFeeShowFree ?? true}
      onInfo={anchor => setExplanation({ title: deliveryLabel, message: translateCopy('This is the charge for bringing your order to your delivery address. For orders from multiple shops, it includes any additional shop pickup charge.'), anchor })} />
    <Divider />
    <View style={styles.row}>
      <Text style={styles.totalLabel}>{translateUI('cart.bill.total', undefined, 'Total due')}</Text>
      <View style={styles.prices}>
        {originalTotal !== undefined && <RupeePrice amount={formatAmount(originalTotal)} size={14} strike style={ORIGINAL_PRICE_STYLE} color="#85878B" />}
        <RupeePrice amount={formatAmount(bill.total)} size={18} style={{ fontFamily: APP_FONT.bold }} color="#171B21" />
      </View>
    </View>
    <BillFeeTooltip explanation={explanation} onClose={() => setExplanation(null)} />
  </View>;
}
const styles = StyleSheet.create({
  card: { borderRadius: 24, backgroundColor: '#FFFFFF', padding: 16, gap: 18 },
  heading: { fontFamily: APP_FONT.bold, fontSize: 18, lineHeight: 24, color: '#1B2027', marginBottom: 1 },
  itemRows: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  labelColumn: { flex: 1, alignItems: 'flex-start' },
  label: { fontFamily: APP_FONT.medium, fontSize: 15, lineHeight: 22, color: '#595E66', flexShrink: 1 },
  prices: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: 4, maxWidth: '55%' },
  free: { fontFamily: APP_FONT.semibold, fontSize: 15, color: '#2E9E77' },
  underlineClip: { height: 1, overflow: 'hidden', marginTop: 1 },
  underline: { height: 2, borderWidth: 1, borderStyle: 'dashed', borderColor: '#96999D' },
  dividerClip: { height: 1, overflow: 'hidden' },
  divider: { height: 2, borderWidth: 1, borderStyle: 'dashed', borderColor: '#DCDDDF' },
  totalLabel: { fontFamily: APP_FONT.bold, fontSize: 16, lineHeight: 23, color: '#171B21' },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tipAmount: { flex: 1 },
  link: { fontFamily: APP_FONT.semibold, fontSize: 15, lineHeight: 22, color: '#155DFC' },
});
