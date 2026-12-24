import { memo, useLayoutEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Easing, ReduceMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { IconlyChevronRight } from '../../../components/icons/iconly';
import { AppImage } from '../../../components/AppImage';
import { useContentText } from '../../../features/language/content/ContentText';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';
import { addToCart } from '../../../store/addToCart';
import { useCartStore } from '../../../store/useCartStore';
import { cartLineId, quickAddCut, requiresProductSelection } from '../../../store/cartIdentity';
import { ProductCardCartControl } from '../../home/products/ProductCardCartControl';
import { DiscountBadge } from '../../home/products/badges/DiscountBadge';
import { PRODUCT_TITLE_FONT } from '../../home/products/ProductTitleLayout';
import {
  CART_CONTROL_DURATION,
  CART_PREVIEW_TILE,
  cartPreviewTileMetrics,
} from '../../home/products/image-area/notchedCardGeometry';
import type { DealZoneItem } from '../useDealZone';

interface Props {
  item: DealZoneItem;
  width: number;
  onPress: (item: DealZoneItem) => void;
}

const amount = (value: number) => (Number.isInteger(value) ? value.toLocaleString('en-IN') : value.toFixed(2));

function discountPercent(price: number, originalPrice?: number): number {
  if (!originalPrice || originalPrice <= price) return 0;
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}

export const DealProductCard = memo(function DealProductCard({ item, width, onPress }: Props) {
  const { product, priceHighlight, promoTag } = item;
  const displayName = useContentText('product', product.id, 'name', product.name);
  const isAvailable = product.isAvailable !== false;
  const chooseOptions = requiresProductSelection(product);
  const cutSize = quickAddCut(product);
  const lineId = cartLineId(product.id, product.defaultVariantId, cutSize);
  const quantity = useCartStore(
    (s) => s.items.find((entry) => entry.id === lineId)?.quantity ?? 0,
  );
  const incrementItem = useCartStore((s) => s.incrementItem);
  const decrementItem = useCartStore((s) => s.decrementItem);
  const pct = discountPercent(product.price, product.originalPrice);
  const tile = cartPreviewTileMetrics(width);
  const expanded = isAvailable && quantity > 0 && !chooseOptions;
  const addWidth = tile.add;
  const stepperWidth = Math.min(84, Math.max(44, width - 14));
  const targetWidth = expanded ? stepperWidth : addWidth;
  const buttonWidth = useSharedValue(targetWidth);
  const lastProductId = useRef(product.id);
  const lastExpanded = useRef(expanded);

  useLayoutEffect(() => {
    if (lastProductId.current !== product.id) {
      lastProductId.current = product.id;
      lastExpanded.current = expanded;
      buttonWidth.value = targetWidth;
    } else if (lastExpanded.current !== expanded) {
      lastExpanded.current = expanded;
      buttonWidth.value = withTiming(targetWidth, {
        duration: CART_CONTROL_DURATION,
        easing: Easing.out(Easing.cubic),
        reduceMotion: ReduceMotion.System,
      });
    } else {
      buttonWidth.value = targetWidth;
    }
  }, [product.id, expanded, targetWidth, buttonWidth]);

  const mrp = product.originalPrice != null && product.originalPrice > product.price
    ? product.originalPrice
    : undefined;

  const handleQuickAdd = () => {
    if (!isAvailable) return;
    if (chooseOptions) {
      onPress(item);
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

  return (
    <Pressable
      testID={`deal-card-${product.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${displayName}, rupees ${amount(product.price)}`}
      onPress={() => onPress(item)}
      style={[styles.card, { width }]}
    >
      <View
        style={[
          styles.photoWrap,
          {
            width,
            height: tile.height,
            borderRadius: tile.radius,
            backgroundColor: CART_PREVIEW_TILE.background,
            borderColor: CART_PREVIEW_TILE.border,
          },
        ]}
      >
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
          <DiscountBadge discount={pct} accessibilityLabel={`${pct}% off`} />
        )}

        {/* Reuse Home's geometric +/- control so icon weight, border, radius,
            haptic feedback, and stepper animation stay identical across the app. */}
        <View style={{ position: 'absolute', right: tile.right, bottom: tile.bottom }}>
          <ProductCardCartControl
            iconOnly
            iconRadius={tile.addRadius}
            disabled={!isAvailable}
            name={displayName}
            quantity={quantity}
            chooseOptions={chooseOptions}
            compact={false}
            addWidth={addWidth}
            pillWidth={stepperWidth}
            animatedWidth={buttonWidth}
            onAdd={handleQuickAdd}
            onIncrement={() => {
              if (isAvailable) incrementItem(lineId);
            }}
            onDecrement={() => decrementItem(lineId)}
          />
        </View>
      </View>

      <View style={styles.details}>
        <Text numberOfLines={2} ellipsizeMode="tail" style={styles.name}>
          {displayName}
        </Text>
        <Text numberOfLines={1} ellipsizeMode="tail" style={styles.weight}>
          {product.weight.trim()}
        </Text>
        <View
          style={styles.priceRow}
          accessible
          accessibilityLabel={mrp != null ? `₹${amount(product.price)}, MRP ₹${amount(mrp)}` : `₹${amount(product.price)}`}
        >
          <View style={[styles.pricePill, priceHighlight && styles.pricePillHighlight]}>
            <Text numberOfLines={1} style={styles.price}>₹{amount(product.price)}</Text>
          </View>
          {mrp != null && (
            <Text numberOfLines={1} style={styles.mrp}>{amount(mrp)}</Text>
          )}
        </View>
        {!!promoTag && (
          <View style={styles.promoStrip}>
            <Text numberOfLines={1} style={styles.promoStripText}>{promoTag}</Text>
            <IconlyChevronRight size={11} color="#7A4B00" />
          </View>
        )}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'column',
    paddingBottom: 4,
  },
  photoWrap: {
    borderWidth: 1,
    borderCurve: 'continuous',
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photo: {
    width: '92%',
    height: '92%',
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
  details: {
    paddingHorizontal: 2,
    paddingTop: 8,
  },
  name: {
    ...PRODUCT_TITLE_FONT,
    lineHeight: 17.5,
    height: 35,
    color: '#1A1A1A',
  },
  weight: {
    marginTop: 4,
    fontFamily: APP_FONT.regular,
    fontSize: 13,
    lineHeight: 17,
    height: 17,
    color: '#86898F',
    includeFontPadding: false,
  },
  priceRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'nowrap',
    gap: 6,
    minHeight: 21,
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
    fontSize: 16,
    lineHeight: 21,
    color: '#1A1A1A',
    includeFontPadding: false,
  },
  mrp: {
    flexShrink: 1,
    fontFamily: APP_FONT.regular,
    fontSize: 14,
    lineHeight: 21,
    color: '#6B6F76',
    textDecorationLine: 'line-through',
    includeFontPadding: false,
  },
  promoStrip: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFF5D6',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  promoStripText: {
    flex: 1,
    fontFamily: APP_FONT.semibold,
    fontSize: 10.5,
    lineHeight: 13,
    color: '#7A4B00',
    includeFontPadding: false,
  },
});
