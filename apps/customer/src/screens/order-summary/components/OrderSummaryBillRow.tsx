import { StyleSheet, View } from 'react-native';
import { RupeePrice } from '../../../components/RupeePrice';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';

const SUCCESS_GREEN = '#1E8457';

interface Props {
  label: string;
  value: number | string;
  discount?: boolean;
  showFree?: boolean;
}

export function OrderSummaryBillRow({
  label,
  value,
  discount = false,
  showFree = false,
}: Props) {
  useLanguageRender();
  const isFree = showFree && value === 0;
  const green = discount || isFree;

  return (
    <View style={styles.row}>
      <Text style={[styles.label, discount && styles.discountLabel]}>{label}</Text>
      {typeof value === 'string' ? (
        <Text style={styles.value}>{value}</Text>
      ) : isFree ? (
        <Text style={styles.freeValue}>
          {translateUI('ui.19f1fa5ec989d121', undefined, 'FREE')}
        </Text>
      ) : (
        <RupeePrice
          amount={value.toFixed(2)}
          size={14}
          prefix={discount ? '-' : undefined}
          style={styles.value}
          color={green ? SUCCESS_GREEN : '#1C1F26'}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  label: {
    flex: 1,
    fontFamily: APP_FONT.medium,
    fontSize: 14.5,
    lineHeight: 19,
    color: '#6E727B',
    includeFontPadding: false,
  },
  discountLabel: {
    color: SUCCESS_GREEN,
  },
  value: {
    fontFamily: APP_FONT.semibold,
    fontSize: 14,
    lineHeight: 18,
    color: '#1C1F26',
    includeFontPadding: false,
  },
  freeValue: {
    fontFamily: APP_FONT.semibold,
    fontSize: 13.5,
    lineHeight: 18,
    color: SUCCESS_GREEN,
    letterSpacing: 0.2,
    includeFontPadding: false,
  },
});
