import { StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import type { OrderSummary } from '../data';

export function ReceiptSellerDetails({ sellers }: { sellers: OrderSummary['sellers'] }) {
  useLanguageRender();
  if (!sellers?.length) return null;

  return (
    <View style={styles.card}>
      {sellers.map((seller, index) => (
        <View
          key={`${seller.orderNumber}:${index}`}
          style={[styles.sellerBlock, index > 0 && styles.dividerTop]}
        >
          <Text style={styles.sellerTitle}>
            {translateUI('receipt.soldBy', { value1: seller.name }, 'Sold by {value1}')}
          </Text>
          <Text style={styles.metaText}>{seller.orderNumber}</Text>
          {seller.address ? <Text style={styles.metaText}>{seller.address}</Text> : null}
          {seller.fssaiNumber ? <Text style={styles.metaText}>FSSAI: {seller.fssaiNumber}</Text> : null}
          {seller.gstin ? <Text style={styles.metaText}>GSTIN: {seller.gstin}</Text> : null}
          {!seller.historical ? (
            <Text style={styles.legacyText}>
              {translateUI(
                'receipt.legacySeller',
                undefined,
                'Seller registration details weren’t recorded for this older order.',
              )}
            </Text>
          ) : null}
        </View>
      ))}
      <View style={styles.dividerTop}>
        <Text style={styles.disclaimerText}>
          {translateUI(
            'receipt.taxInvoice',
            undefined,
            'This is your order receipt. Where GST applies, request the seller’s tax invoice via Help on this order.',
          )}
        </Text>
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
  sellerBlock: {
    gap: 4,
  },
  sellerTitle: {
    fontFamily: APP_FONT.semibold,
    fontSize: 15,
    lineHeight: 20,
    color: '#1C1F26',
    marginBottom: 2,
    includeFontPadding: false,
  },
  metaText: {
    fontFamily: APP_FONT.regular,
    fontSize: 13.5,
    lineHeight: 19,
    color: '#5B606B',
    includeFontPadding: false,
  },
  legacyText: {
    marginTop: 4,
    fontFamily: APP_FONT.regular,
    fontSize: 12.5,
    lineHeight: 17,
    color: '#7B808C',
    includeFontPadding: false,
  },
  dividerTop: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#EBEDF0',
    paddingTop: 12,
  },
  disclaimerText: {
    fontFamily: APP_FONT.regular,
    fontSize: 12.5,
    lineHeight: 18,
    color: '#7B808C',
    includeFontPadding: false,
  },
});
