import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { IconlyChevronRight } from '../../../components/icons/iconly';
import { AppImage } from '../../../components/AppImage';
import { APP_FONT } from '../../../theme/fonts';
import { addToCart } from '../../../store/addToCart';
import { useCartStore } from '../../../store/useCartStore';
import { cartLineId, quickAddCut, requiresProductSelection } from '../../../store/cartIdentity';
import type { DealZoneItem } from '../useDealZone';

interface Props {
  item: DealZoneItem;
  width: number;
  onPress: (item: DealZoneItem) => void;
}

function formatPrice(value: number): string {
  return Number.isInteger(value) ? value.toLocaleString('en-IN') : value.toFixed(2);
}

function discountPercent(price: number, originalPrice?: number): number {
  if (!originalPrice || originalPrice <= price) return 0;
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}

export const DealProductCard = memo(function DealProductCard({ item, width, onPress }: Props) {
  const { product, priceHighlight, promoTag } = item;
  const isAvailable = product.isAvailable !== false;
  const cutSize = quickAddCut(product);
  const lineId = cartLineId(product.id, product.defaultVariantId, cutSize);
  const quantity = useCartStore(
    (s) => s.items.find((entry) => entry.id === lineId)?.quantity ?? 0,
  );
  const incrementItem = useCartStore((s) => s.incrementItem);
  const decrementItem = useCartStore((s) => s.decrementItem);
  const pct = discountPercent(product.price, product.originalPrice);
  const photoHeight = Math.round(width * 0.96);
  const disabled = !isAvailable;

  const handleQuickAdd = () => {
    if (disabled) return;
    if (requiresProductSelection(product)) {
      onPress(item);
      return;
    }
    if (quantity > 0) {
      incrementItem(lineId);
      return;
    }
    addToCart({
      isAvailable,
      id: lineId,
      productId: product.id,
      category: product.categoryLabel,
      variantId: product.defaultVariantId,
      cutSize,
      name: product.name,
      weight: product.weight,
      price: product.price,
      originalPrice: product.originalPrice,
      storeId: product.storeId ?? '',
      storeName: product.storeName,
      imageUrl: product.imageUrl,
    });
  };

  const handleDecrement = () => {
    decrementItem(lineId);
  };

  return (
    <Pressable
      testID={`deal-card-${product.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${product.name}, rupees ${formatPrice(product.price)}`}
      onPress={() => onPress(item)}
      style={[styles.card, { width }]}
    >
      <View style={[styles.photoWrap, { width, height: photoHeight, backgroundColor: product.bgColor || '#F5F6F8' }]}>
        {product.imageUrl ? (
          <AppImage
            source={{ uri: product.imageUrl }}
            hintWidthDp={width}
            style={styles.photo}
            contentFit="contain"
          />
        ) : (
          <View style={styles.photoFallback}>
            <Text style={styles.photoFallbackText}>%</Text>
          </View>
        )}

        {pct > 0 && (
          <View style={styles.discountRibbon}>
            <Text style={styles.discountPct}>{pct}%</Text>
            <Text style={styles.discountOff}>OFF</Text>
          </View>
        )}

        {quantity > 0 ? (
          <View style={styles.stepper}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Remove one ${product.name}`}
              hitSlop={6}
              onPress={handleDecrement}
              style={styles.stepperBtn}
            >
              <Text style={styles.stepperText}>−</Text>
            </Pressable>
            <Text style={styles.stepperQty}>{quantity}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Add one more ${product.name}`}
              hitSlop={6}
              onPress={handleQuickAdd}
              style={styles.stepperBtn}
            >
              <Text style={styles.stepperText}>+</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            testID={`deal-add-${product.id}`}
            accessibilityRole="button"
            accessibilityLabel={`Add ${product.name} to cart`}
            disabled={disabled}
            hitSlop={6}
            onPress={handleQuickAdd}
            style={[styles.addBtn, disabled && styles.addBtnDisabled]}
          >
            <Text style={styles.addBtnText}>+</Text>
          </Pressable>
        )}
      </View>

      <Text numberOfLines={2} style={styles.name}>{product.name}</Text>
      {!!product.weight && <Text numberOfLines={1} style={styles.weight}>{product.weight}</Text>}

      <View style={styles.priceRow}>
        <View style={[styles.pricePill, priceHighlight && styles.pricePillHighlight]}>
          <Text style={styles.price}>₹{formatPrice(product.price)}</Text>
        </View>
        {product.originalPrice != null && product.originalPrice > product.price && (
          <Text style={styles.mrp}>₹{formatPrice(product.originalPrice)}</Text>
        )}
      </View>

      {!!promoTag && (
        <View style={styles.promoStrip}>
          <Text numberOfLines={1} style={styles.promoStripText}>{promoTag}</Text>
          <IconlyChevronRight size={11} color="#7A4B00" />
        </View>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'column',
  },
  photoWrap: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ECEDEF',
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photo: {
    width: '90%',
    height: '90%',
  },
  photoFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoFallbackText: {
    fontFamily: APP_FONT.extrabold,
    fontSize: 28,
    color: '#1E5B33',
    opacity: 0.25,
  },
  discountRibbon: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: '#00A650',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderBottomRightRadius: 9,
    alignItems: 'center',
  },
  discountPct: {
    fontFamily: APP_FONT.extrabold,
    fontSize: 10.5,
    lineHeight: 11,
    color: '#FFFFFF',
  },
  discountOff: {
    fontFamily: APP_FONT.bold,
    fontSize: 7.5,
    lineHeight: 8.5,
    color: '#FFFFFF',
  },
  addBtn: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E11D48',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnDisabled: {
    opacity: 0.4,
  },
  addBtnText: {
    fontFamily: APP_FONT.bold,
    fontSize: 18,
    lineHeight: 20,
    color: '#E11D48',
    includeFontPadding: false,
  },
  stepper: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#E11D48',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    gap: 6,
  },
  stepperBtn: {
    paddingHorizontal: 2,
  },
  stepperText: {
    fontFamily: APP_FONT.bold,
    fontSize: 15,
    lineHeight: 17,
    color: '#FFFFFF',
  },
  stepperQty: {
    fontFamily: APP_FONT.bold,
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  name: {
    marginTop: 6,
    fontFamily: APP_FONT.medium,
    fontSize: 12,
    lineHeight: 15,
    color: '#111827',
    minHeight: 30,
  },
  weight: {
    marginTop: 2,
    fontFamily: APP_FONT.regular,
    fontSize: 11,
    lineHeight: 14,
    color: '#6B7280',
  },
  priceRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
  pricePill: {
    borderRadius: 4,
  },
  pricePillHighlight: {
    backgroundColor: '#FFE84A',
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  price: {
    fontFamily: APP_FONT.bold,
    fontSize: 13,
    lineHeight: 16,
    color: '#111827',
  },
  mrp: {
    fontFamily: APP_FONT.regular,
    fontSize: 11,
    lineHeight: 14,
    color: '#6B7280',
    textDecorationLine: 'line-through',
  },
  promoStrip: {
    marginTop: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFF5D6',
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  promoStripText: {
    flex: 1,
    fontFamily: APP_FONT.semibold,
    fontSize: 10,
    lineHeight: 12,
    color: '#7A4B00',
  },
});
