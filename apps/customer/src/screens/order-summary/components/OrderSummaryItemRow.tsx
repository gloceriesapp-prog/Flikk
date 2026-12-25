import { StyleSheet, View } from 'react-native';
import { AppImage } from '../../../components/AppImage';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { CUT_SIZE_LABEL, SERVING_LABEL } from '../../../store/cartIdentity';
import { APP_FONT } from '../../../theme/fonts';
import { PLACEHOLDER_IMAGE_URI } from '../../../theme/placeholderImage';
import type { SummaryItem } from '../data';
import { formatOrderPrice } from '../utils/formatOrderPrice';

export function OrderSummaryItemRow({
  item,
  first,
  last,
}: {
  item: SummaryItem;
  first: boolean;
  last: boolean;
}) {
  const metaParts = [
    item.unit_at_order ?? item.products?.unit,
    item.cut_size ? CUT_SIZE_LABEL[item.cut_size] : null,
    item.option_name_at_order,
    item.serving ? SERVING_LABEL[item.serving] : null,
    `Qty ${item.quantity}`,
  ].filter(Boolean);

  return (
    <View style={[styles.outer, last && styles.outerLast]}>
      <View style={[styles.row, !first && styles.rowBorder]}>
        <View style={styles.imageFrame}>
          <AppImage
            source={{ uri: item.products?.image_url || PLACEHOLDER_IMAGE_URI }}
            className="h-full w-full"
            resizeMode="cover"
          />
        </View>
        <View style={styles.details}>
          <Text style={styles.name} numberOfLines={3}>
            {item.products?.name ?? 'Item'}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {metaParts.join(' · ')}
          </Text>
          <View style={styles.bottomRow}>
            <Text style={styles.price}>
              {formatOrderPrice(item.unit_price_at_order * item.quantity)}
            </Text>
            <Text style={styles.store} numberOfLines={1} ellipsizeMode="tail">
              {item.storeName}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    marginHorizontal: 18,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
  },
  outerLast: {
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    paddingBottom: 6,
    shadowColor: '#101828',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
  },
  rowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#EBEDF0',
  },
  imageFrame: {
    width: 72,
    height: 72,
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E3E6EE',
    backgroundColor: '#F8F9FC',
    overflow: 'hidden',
    flexShrink: 0,
  },
  details: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontFamily: APP_FONT.semibold,
    fontSize: 14.5,
    lineHeight: 20,
    color: '#1C1F26',
    includeFontPadding: false,
  },
  meta: {
    marginTop: 4,
    fontFamily: APP_FONT.medium,
    fontSize: 12.5,
    lineHeight: 16,
    color: '#6E727B',
    includeFontPadding: false,
  },
  bottomRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  price: {
    fontFamily: APP_FONT.bold,
    fontSize: 14.5,
    lineHeight: 18,
    color: '#1C1F26',
    includeFontPadding: false,
  },
  store: {
    maxWidth: '60%',
    flexShrink: 1,
    textAlign: 'right',
    fontFamily: APP_FONT.medium,
    fontSize: 12.5,
    lineHeight: 16,
    color: '#7B808C',
    includeFontPadding: false,
  },
});
