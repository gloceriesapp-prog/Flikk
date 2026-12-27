import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import { IconlyDiscountTag } from '../../../components/icons/IconlyDiscountTag';
import type { CheckoutQuote } from '../../../api/checkout';
import { APP_FONT } from '../../../theme/fonts';
import { originalBillTotal } from '../quote/billComparison';
import { CART_COLORS } from '../cartStyles';

// Wavy top edge: 20 waves in a 400-wide box.
const WAVE = `M0 6q5 -6 10 0${'t10 0'.repeat(39)}V12H0Z`;

/** Saving on the server's bill, or nothing. Display only. */
export function billSavings(bill: CheckoutQuote['bill'] | undefined): number {
  const original = bill ? originalBillTotal(bill) : undefined;
  return bill && original !== undefined ? Math.round((original - bill.total) * 100) / 100 : 0;
}

export function SavingsStrip({ bill }: { bill: CheckoutQuote['bill'] | undefined }) {
  useLanguageRender();
  const savings = billSavings(bill);
  if (savings <= 0) return null;
  const amount = Number.isInteger(savings) ? String(savings) : savings.toFixed(2);
  return <View testID="checkout-savings">
    <Svg accessible={false} width="100%" height={8} viewBox="0 0 400 12" preserveAspectRatio="none">
      <Path d={WAVE} fill={CART_COLORS.saveBand} />
    </Svg>
    <View style={styles.band}>
      <View pointerEvents="none" style={styles.watermark}><IconlyDiscountTag size={52} color={CART_COLORS.save} /></View>
      <IconlyDiscountTag size={20} color={CART_COLORS.save} />
      <Text style={styles.text}>{translateUI('cart.savings.strip', { value1: amount }, 'Congrats! You saved ₹{value1} from this order')}</Text>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  band: { flexDirection: 'row', alignItems: 'center', gap: 8, overflow: 'hidden', paddingHorizontal: 16, paddingTop: 6, paddingBottom: 14, marginTop: -1,
    backgroundColor: CART_COLORS.saveBand, borderBottomLeftRadius: 16, borderBottomRightRadius: 16 },
  watermark: { position: 'absolute', right: -6, bottom: -10, opacity: 0.14 },
  text: { flex: 1, fontFamily: APP_FONT.semibold, fontSize: 15, lineHeight: 21, color: CART_COLORS.title },
});
