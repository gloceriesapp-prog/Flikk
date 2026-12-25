import { StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import type { OrderSummary } from '../data';

function DetailRow({ label, value, last }: { label: string; value: string; last?: boolean }) {
  useLanguageRender();
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <Text style={styles.label}>{label}</Text>
      <Text selectable style={styles.value}>
        {value}
      </Text>
    </View>
  );
}

export function OrderSummaryDetailsCard({ summary }: { summary: OrderSummary }) {
  useLanguageRender();
  const date = new Date(summary.placedAt);
  const dateLabel = Number.isFinite(date.getTime())
    ? date.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : 'Not available';

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.headerTitle}>
        {translateUI('ui.f7f1ee7d515fa8c6', undefined, 'Order details')}
      </Text>
      <View>
        <DetailRow
          label={
            summary.orderNumbers.length > 1
              ? translateUI('ui.3f7147c7a1c83d2e', undefined, 'Order IDs')
              : translateUI('ui.d89d8487ce8223d1', undefined, 'Order ID')
          }
          value={summary.orderNumbers.join('\n')}
        />
        <DetailRow
          label={translateUI('ui.7048f38b33f135df', undefined, 'Payment')}
          value={summary.paymentLabel}
        />
        <DetailRow
          label={translateUI('ui.bef9707be900fb31', undefined, 'Placed on')}
          value={dateLabel}
          last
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
    paddingTop: 18,
    paddingBottom: 6,
    shadowColor: '#101828',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  headerTitle: {
    fontFamily: APP_FONT.bold,
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: -0.2,
    color: '#1C1F26',
    marginBottom: 4,
    includeFontPadding: false,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 16,
    paddingVertical: 12,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#EBEDF0',
  },
  label: {
    fontFamily: APP_FONT.medium,
    fontSize: 14.5,
    lineHeight: 20,
    color: '#6E727B',
    includeFontPadding: false,
  },
  value: {
    flex: 1,
    minWidth: 0,
    textAlign: 'right',
    fontFamily: APP_FONT.semibold,
    fontSize: 14.5,
    lineHeight: 20,
    color: '#1C1F26',
    includeFontPadding: false,
  },
});
