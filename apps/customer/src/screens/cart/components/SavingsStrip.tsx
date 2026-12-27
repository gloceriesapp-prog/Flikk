import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import { IconlyDiscountBadge } from '../../../components/icons/IconlyDiscountBadge';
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
  const text = translateUI('cart.savings.strip', { value1: amount }, 'Congrats! You saved ₹{value1} from this order');
  const [before, after] = text.split(`₹${amount}`);
  return <View testID="checkout-savings">
    {/* White above the waves, on the header and the summary card alike. */}
    <View style={styles.edge}>
      <Svg accessible={false} width="100%" height={8} viewBox="0 0 400 12" preserveAspectRatio="none">
        <Path d={WAVE} fill={CART_COLORS.saveBand} />
      </Svg>
    </View>
    <View style={styles.band}>
      <View pointerEvents="none" style={styles.watermarkSmall}><IconlyDiscountBadge size={30} color={CART_COLORS.save} /></View>
      <View pointerEvents="none" style={styles.watermark}><IconlyDiscountBadge size={52} color={CART_COLORS.save} /></View>
      <IconlyDiscountBadge size={24} color={CART_COLORS.save} />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.text}>
        {after === undefined ? text : <>{before}<Text style={styles.amount}>₹{amount}</Text>{after}</>}
      </Text>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  edge: { backgroundColor: CART_COLORS.card },
  band: { flexDirection: 'row', alignItems: 'center', gap: 6, overflow: 'hidden', paddingHorizontal: 14, paddingTop: 6, paddingBottom: 14, marginTop: -1,
    backgroundColor: CART_COLORS.saveBand, borderBottomLeftRadius: 16, borderBottomRightRadius: 16 },
  watermark: { position: 'absolute', right: -8, bottom: -12, opacity: 0.14 },
  watermarkSmall: { position: 'absolute', right: 34, top: -8, opacity: 0.12 },
  text: { flex: 1, fontFamily: APP_FONT.medium, fontSize: 14, lineHeight: 21, color: CART_COLORS.title },
  amount: { fontFamily: APP_FONT.bold, fontSize: 15, color: CART_COLORS.title },
});
