import { StyleSheet, View } from 'react-native';
import { RupeePrice } from '../../../components/RupeePrice';
import { IconlyReceipt } from '../../../components/icons/IconlyReceipt';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import { rewardTitle } from '../../../features/welcome-offer/messages';
import type { OrderSummary } from '../data';
import { OrderSummaryBillRow } from './OrderSummaryBillRow';

export function OrderSummaryBillCard({ summary }: { summary: OrderSummary }) {
  useLanguageRender();
  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <IconlyReceipt size={19} color="#1C1F26" />
        <Text accessibilityRole="header" style={styles.headerTitle}>
          {translateUI('ui.e6b3572e3ff7d479', undefined, 'Bill details')}
        </Text>
      </View>

      <View style={styles.group}>
        <OrderSummaryBillRow
          label={translateUI('ui.70c803752ac236f1', undefined, 'Total MRP')}
          value={summary.totalMrp ?? 'Not recorded'}
        />
        <OrderSummaryBillRow
          label={translateUI('ui.d1659e88f53633d6', undefined, 'Our discount')}
          value={summary.productDiscount ?? 'Not recorded'}
          discount={summary.productDiscount !== null}
        />
        <OrderSummaryBillRow
          label={translateUI('ui.d553c925556436d1', undefined, 'Our price')}
          value={summary.ourPrice}
        />
        {summary.welcome ? (
          <OrderSummaryBillRow
            label={translateUI('welcomeOffer.bill.line', { reward: rewardTitle(summary.welcome) }, 'Welcome offer: {reward}')}
            value={summary.discount}
            discount
            showFree
          />
        ) : summary.discount > 0 && (
          <OrderSummaryBillRow
            label={translateUI('ui.40a91b6b4c31d675', undefined, 'Coupon discount')}
            value={summary.discount}
            discount
          />
        )}
      </View>

      <View style={[styles.group, styles.dividerTop]}>
        <OrderSummaryBillRow
          label={translateUI('ui.f6a71f682e999a0a', undefined, 'Item total')}
          value={summary.itemTotal}
        />
        <OrderSummaryBillRow
          label={translateUI('ui.43131a04c8e423c3', undefined, 'Delivery fee')}
          value={summary.deliveryFee}
          showFree
        />
        <OrderSummaryBillRow
          label={translateUI('ui.62079a335df06ab3', undefined, 'Handling fee')}
          value={summary.handlingFee}
          showFree
        />
        {summary.tipAmount > 0 && (
          <OrderSummaryBillRow
            label={translateUI('ui.858a2eb289f14ac1', undefined, 'Tip for your rider')}
            value={summary.tipAmount}
          />
        )}
      </View>

      <View style={[styles.totalRow, styles.dividerTop]}>
        <Text style={styles.totalLabel}>
          {translateUI('ui.20f3f9a87a9f694b', undefined, 'Grand Total')}
        </Text>
        <RupeePrice
          amount={summary.total.toFixed(2)}
          size={17.5}
          style={styles.totalValue}
          color="#1C1F26"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 18,
    gap: 14,
    shadowColor: '#101828',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontFamily: APP_FONT.bold,
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: -0.2,
    color: '#1C1F26',
    includeFontPadding: false,
  },
  group: {
    gap: 11,
  },
  dividerTop: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#EBEDF0',
    paddingTop: 14,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  totalLabel: {
    flex: 1,
    fontFamily: APP_FONT.bold,
    fontSize: 15.5,
    lineHeight: 20,
    color: '#1C1F26',
    includeFontPadding: false,
  },
  totalValue: {
    fontFamily: APP_FONT.bold,
    includeFontPadding: false,
  },
});
