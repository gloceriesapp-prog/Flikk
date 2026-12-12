import Svg, { Path } from 'react-native-svg';
import { merchandisingBadge } from './merchandisingBadge';
import { ProductMerchandisingBadge } from './ProductMerchandisingBadge';
import { useContentText } from "../../../features/language/content/ContentText";
import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { memo, useContext, useLayoutEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { APP_FONT } from '../../../theme/fonts';
import { FlavourPickerSheet } from '../../../components/FlavourPicker/FlavourPickerSheet';
import { useSharedValue, withTiming, ReduceMotion, Easing } from 'react-native-reanimated';
import { ProductCardWidthContext } from './ProductCardLayout';
import { NotchedProductGallery } from './image-area/NotchedProductGallery';
import { useShowProductShadow } from '../../../components/ProductImage';
import { CART_CONTROL_DURATION, CART_PREVIEW_TILE, PHOTO_HEIGHT_RATIO, cartPreviewTileMetrics, notchedCardMetrics } from './image-area/notchedCardGeometry';
import { stockLabel } from '../../../components/stockLabel';
import { ProductCardCartControl } from './ProductCardCartControl';
import { discountPercentLabel } from '../../../components/priceComparison';
import { cartLineId, quickAddCut, requiresProductSelection } from '../../../store/cartIdentity';
import { useCartStore } from '../../../store/useCartStore';
import { addToCart } from '../../../store/addToCart';
import { preorderMinimumLabel } from '../../../store/preorderQuantity';
import { SlotDeliveryTag } from '../../../components/SlotDeliveryTag';
import { useProductAvailability } from './useProductAvailability';
import { useCategoryWindows, useDeliveryEstimateMinutes } from '../../../api/deliverySettings';
import { type CategoryDeliveryWindow } from '../../../utils/deliveryWindow';
import type { Product } from './types';

interface Props {
  product: Product;
  widthClassName?: string;
  showDiscountBadge?: boolean;
  showImage?: boolean;
  // Smaller typography for narrow festival rails; actions keep one layout.
  compact?: boolean;
  cartPreview?: boolean;
  // Festival panel sits on a dark maroon bg — switch the background-less
  // detail text (name/price/%OFF) to light treatments so it stays readable.
  // Everything with its own light chip/pill bg is left untouched.
  onDark?: boolean;
  onPress?: () => void;
  onAdd?: () => void;
  // Delivery estimate shown on the card (pill above the price).
  // Lifted from the parent section so one shared 30s browse-clock tick / a
  // delivery-settings refetch re-renders the section node once instead of
  // every card. ProductCard supplies these — either passing a section's
  // lifted values straight through, or self-subscribing for standalone
  // placements outside a big grid. Passed as primitives (not the availability
  // object) so React.memo's default shallow compare bails on a tick that
  // didn't actually change this card's availability.
  estimatedMinutes?: number;
  // Slower categories' ranges (lifted with estimatedMinutes).
  categoryWindows?: CategoryDeliveryWindow[];
  isAvailable: boolean;
  availabilityLabel?: string;
}

// Discount badge (top-left of the photo) and price formatting.
const DISCOUNT_BADGE = '#00A650';
// Discount tag: a block with a zigzag foot (BADGE_TEETH points, BADGE_ZIG
// deep); its top-left corner is rounded by the photo box's own clipping.
const BADGE_W = 38;
const BADGE_H = 34;
const BADGE_ZIG = 4;
const BADGE_TEETH = 4;
const BADGE_PATH = (() => {
  const step = BADGE_W / BADGE_TEETH;
  let d = `M0 0H${BADGE_W}V${BADGE_H}`;
  for (let k = BADGE_TEETH - 1; k >= 0; k--) d += `L${k * step + step / 2} ${BADGE_H + BADGE_ZIG}L${k * step} ${BADGE_H}`;
  return `${d}Z`;
})();
const rupees = (value: number) => `₹${Number.isInteger(value) ? value.toLocaleString('en-IN') : value.toFixed(2)}`;

function ProductCardViewImpl({ product, widthClassName = 'w-[32%]', showImage = true, compact = false, cartPreview = true, onDark = false, onPress, onAdd, estimatedMinutes, categoryWindows, isAvailable, availabilityLabel }: Props) {
  useLanguageRender();
  const {
    id,
    name,
    weight,
    price,
    originalPrice,
    imageUrl,
    storeId,
    storeName,
    isVeg,
  } = product;


  const displayName = useContentText('product', id, 'name', name);
  const chooseOptions = requiresProductSelection(product);
  // Distinct pack sizes beyond the shown one (for the size pill's arrow).
  const packs: string[] = product.variants?.length ? product.variants.map(variant => variant.label) : product.sizeOptions ?? [weight];
  const additionalSizeCount = new Set(packs.map(label => label.trim().toLowerCase()).filter(Boolean)).size - 1;

  const photos = useMemo(() => product.imageUrls?.length ? product.imageUrls : imageUrl ? [imageUrl] : [], [product.imageUrls, imageUrl]);
  const discount = discountPercentLabel(price, originalPrice);
  const badge = merchandisingBadge(product.freshnessTag);
  const stockStatus = isAvailable
    ? stockLabel(product.availableQuantity, (product.availableQuantity ?? 0) < 5)
    : availabilityLabel ?? 'Unavailable';
  const cutSize = quickAddCut(product);
  const lineId = cartLineId(id, product.defaultVariantId, cutSize);
  const quantity = useCartStore((state) => state.items.find((item) => item.id === lineId)?.quantity ?? 0);
  const incrementItem = useCartStore((state) => state.incrementItem);
  const decrementItem = useCartStore((state) => state.decrementItem);

  const showShadow = useShowProductShadow(product);
  const knownWidth = useContext(ProductCardWidthContext);
  const [measuredWidth, setImageWidth] = useState(0);
  const imageWidth = knownWidth ?? measuredWidth;
  const metrics = notchedCardMetrics(imageWidth || 120);
  const tile = cartPreviewTileMetrics(imageWidth || 98);
  const expanded = isAvailable && quantity > 0 && !chooseOptions;
  // ADD sits in the price row at the right (about half the card wide), then
  // the stepper. With a choice of packs/flavours it says "N options" under ADD.
  const addWidth = cartPreview ? tile.add : Math.round(Math.max(60, (imageWidth || 120) * 0.5));
  const stepperWidth = cartPreview ? Math.min(84, Math.max(44, (imageWidth || 98) - 14)) : Math.max(84, addWidth);
  const optionCount = chooseOptions ? Math.max(additionalSizeCount + 1, product.options?.length ?? 0) : 0;
  const optionsLabel = optionCount > 1 ? translateUI('ui.product_card_options', { value1: optionCount }, '{value1} options') : undefined;
  const mrp = originalPrice != null && originalPrice > price ? originalPrice : undefined;
  const buttonWidth = useSharedValue(expanded ? stepperWidth : addWidth);
  useLayoutEffect(() => {
    buttonWidth.value = withTiming(expanded ? stepperWidth : addWidth, { duration: CART_CONTROL_DURATION, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
  }, [expanded, stepperWidth, addWidth, buttonWidth]);

  const cartControl = (
    <ProductCardCartControl iconOnly={cartPreview} iconRadius={cartPreview ? tile.addRadius : undefined} disabled={!isAvailable} name={displayName} quantity={quantity} chooseOptions={chooseOptions} compact={compact} addWidth={addWidth} pillWidth={stepperWidth} animatedWidth={buttonWidth} optionsLabel={cartPreview ? undefined : optionsLabel}
      onAdd={() => {
        if (!isAvailable) return;
        if (chooseOptions) { onAdd?.(); return; }
        addToCart({ isAvailable, id: lineId, productId: id, category: product.categoryLabel, variantId: product.defaultVariantId, cutSize, name, weight, price, originalPrice, storeId: storeId ?? '', storeName, imageUrl });
      }}
      onIncrement={() => { if (isAvailable) incrementItem(lineId); }} onDecrement={() => decrementItem(lineId)} />
  );

  const ink = onDark ? 'text-white' : 'text-[#1A1A1A]';
  const muted = onDark ? 'text-white/70' : 'text-[#6B6F76]';
  return (
    <Pressable onPress={onPress} className={`${widthClassName} gap-0`}>
      {/* Photo in a soft grey rounded box, product centred; discount badge
          tucked into the top-left corner. */}
      {showImage && (
        <View testID={`product-image-${id}`} className={`relative w-full overflow-hidden rounded-[18px] ${onDark ? 'bg-white/10' : 'bg-[#F6F7F9]'}`}
          style={{ aspectRatio: cartPreview ? 1 / 1.3 : 1 / PHOTO_HEIGHT_RATIO, ...(cartPreview ? { borderWidth: 1, borderColor: CART_PREVIEW_TILE.border, borderRadius: tile.radius, borderCurve: 'continuous', backgroundColor: CART_PREVIEW_TILE.background } : {}) }}
          onLayout={event => {
            if (knownWidth !== undefined) return;
            const width = event.nativeEvent?.layout?.width;
            if (width == null || !Number.isFinite(width) || width <= 0) return;
            setImageWidth(previous => Math.abs(previous - width) < 0.5 ? previous : width);
          }}>
          {imageWidth > 0 && <NotchedProductGallery key={`${id}:${photos.join('|')}:${imageWidth}`}
            images={photos} width={imageWidth} height={cartPreview ? tile.height : metrics.height}
            diameter={metrics.diameter} buttonWidth={buttonWidth} notched={false} showShadow={showShadow && photos[0] === imageUrl} resizeMode={cartPreview ? 'contain' : 'cover'} surfaceColor={cartPreview ? CART_PREVIEW_TILE.background : undefined} photoTint={cartPreview ? 'transparent' : undefined} />}
          {cartPreview && <View style={{ position: 'absolute', right: tile.right, bottom: tile.bottom }}>{cartControl}</View>}
          {badge ? <ProductMerchandisingBadge label={badge} cardWidth={imageWidth || 120} /> : discount && discount !== '<1' ? (
            <View pointerEvents="none" accessible accessibilityLabel={translateUI('ui.card_discount', { value1: discount }, '{value1}% off')}
              className="absolute left-0 top-0 items-center" style={{ width: BADGE_W, height: BADGE_H + BADGE_ZIG, paddingTop: 5 }}>
              <Svg width={BADGE_W} height={BADGE_H + BADGE_ZIG} style={{ position: 'absolute', left: 0, top: 0 }}>
                <Path d={BADGE_PATH} fill={DISCOUNT_BADGE} />
              </Svg>
              <Text className="text-[12.5px] font-extrabold leading-[14px] text-white">{discount}%</Text>
              <Text className="text-[11.5px] font-extrabold leading-[13px] text-white">OFF</Text>
            </View>
          ) : null}
          {typeof isVeg === 'boolean' && <View pointerEvents="none" accessible accessibilityLabel={isVeg ? translateUI("ui.9d3f65348b248007", undefined, "Vegetarian") : translateUI("ui.df42d91d647a1c1c", undefined, "Non-vegetarian")} className="absolute right-2 top-2 rounded-[3px] border bg-white p-0.5" style={{ borderColor: isVeg ? '#00A650' : '#E23744' }}>
            <View className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: isVeg ? '#00A650' : '#E23744' }} />
          </View>}
        </View>
      )}

      {/* Name and pack size; then MRP over price with ADD at the right.
          Fixed name and MRP heights keep the details aligned across cards.
          Extra notes go under the price. */}
      <View className={cartPreview ? 'px-0.5 pt-2' : 'px-0.5 pt-2.5'}>
        <Text style={cartPreview ? cardText.tileName : cardText.name} className={onDark ? 'text-white' : cartPreview ? 'text-[#1A1A1A]' : 'text-[#1E2026]'} numberOfLines={2} ellipsizeMode="tail">{displayName}</Text>
        <Text numberOfLines={1} ellipsizeMode="tail" style={cartPreview ? cardText.tileWeight : cardText.weight} className={`${cartPreview ? 'mt-1' : 'mt-2'} ${onDark ? 'text-white/75' : 'text-[#86898F]'}`}
          accessibilityLabel={weight.trim() && additionalSizeCount > 0 ? translateUI("ui.fde5aa8899a6cfe3", {value1: weight, value2: additionalSizeCount, value3: additionalSizeCount === 1 ? 'size' : 'sizes'}, "{value1}, {value2} more {value3}") : weight}>{weight.trim()}</Text>
        {cartPreview ? (
          // Tile card: price, then the struck MRP beside it on one line.
          <View className="mt-1 flex-row items-baseline gap-1">
            <Text numberOfLines={1} style={cardText.price} className={ink}>{rupees(price)}</Text>
            {mrp != null && <Text numberOfLines={1} style={cardText.mrp} className={`flex-shrink line-through ${muted}`}>{rupees(mrp)}</Text>}
          </View>
        ) : <View className="mt-1.5 flex-row items-center justify-between gap-1">
          <View className="min-w-0 flex-shrink">
            <Text numberOfLines={1} className={`h-[15px] text-[11.5px] leading-[15px] line-through ${muted}`}>{mrp != null ? rupees(mrp) : ''}</Text>
            <Text numberOfLines={1} className={`text-[16px] font-extrabold leading-[21px] ${ink}`}>{rupees(price)}</Text>
          </View>
          {cartControl}
        </View>}
        {product.slotDelivery === 'required' ? <View className="mt-1.5"><SlotDeliveryTag onDark={onDark} /></View> : null}
        {stockStatus ? <Text className="mt-1 text-[11px] font-semibold leading-[15px]" style={{ color: onDark ? '#FFB4AB' : '#D92D20' }}>{stockStatus}</Text> : null}
        {product.preorder ? (
          <View className={`mt-1.5 self-start rounded-md px-1.5 py-0.5 ${onDark ? 'bg-white/15' : 'bg-[#F1EAF4]'}`}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} className={`text-[10px] font-semibold ${onDark ? 'text-white' : 'text-[#4A2C5A]'}`}>{preorderMinimumLabel(product.preorder.minQty, product.weight)}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

// Memoized: this is the heavy presentational node (full View/Text tree +
// NativeWind class processing + icons). Default shallow compare is correct —
// every prop is a primitive or a referentially-stable value: `product` keeps
// its identity across browse-clock ticks (the list array isn't rebuilt), and
// `onPress` is a useCallback in ProductCard. The per-card cart store
// subscriptions still live inside, so quantity changes re-render as
// before; only the shared clock + delivery-settings subscriptions were lifted
// out to the section.
export const ProductCardView = memo(ProductCardViewImpl);

// Self-subscribing presentational card: for the few places that render the
// card WITHOUT ProductCard's tap-to-open detail sheet (preview/sample tiles,
// the similar-products grid inside the detail sheet). It owns the clock +
// delivery-settings subscription so those call sites don't duplicate it, and
// still feeds the memoized view primitives (so a tick that doesn't change this
// product's availability won't re-render the heavy node). NOT for big grids —
// there a section lifts the subscription once and feeds ProductCard.
export function SelfServiceProductCardView(
  props: Omit<Props, 'estimatedMinutes' | 'isAvailable' | 'availabilityLabel'>,
) {
  useLanguageRender();
  const availability = useProductAvailability(props.product);
  const estimatedMinutes = useDeliveryEstimateMinutes();
  const categoryWindows = useCategoryWindows();
  const [pickerOpen, setPickerOpen] = useState(false);
  return (
    <><ProductCardView
      {...props}
      onAdd={() => setPickerOpen(true)}
      estimatedMinutes={estimatedMinutes}
      categoryWindows={categoryWindows}
      isAvailable={availability.isAvailable}
      availabilityLabel={availability.label}
    /><FlavourPickerSheet product={props.product} visible={pickerOpen} onClose={() => setPickerOpen(false)} isAvailable={availability.isAvailable} availabilityLabel={availability.label} /></>
  );
}

// One type treatment on both platforms: firm two-line names, quieter pack text.
// Fixed text slots keep neighbouring card prices and Add controls aligned.
const cardText = StyleSheet.create({
  name: { fontFamily: APP_FONT.semibold, fontSize: 14, lineHeight: 18, height: 36, letterSpacing: -0.15, includeFontPadding: false },
  weight: { fontFamily: APP_FONT.regular, fontSize: 13, lineHeight: 18, height: 18, includeFontPadding: false },
  // Tile card text, measured from the reference (2-line name, grey size,
  // price with the struck MRP beside it). Fixed heights keep rows aligned.
  tileName: { fontFamily: APP_FONT.semibold, fontSize: 14, lineHeight: 17.5, height: 35, letterSpacing: -0.15, includeFontPadding: false },
  tileWeight: { fontFamily: APP_FONT.medium, fontSize: 13, lineHeight: 17, height: 17, includeFontPadding: false },
  price: { fontFamily: APP_FONT.extrabold, fontSize: 16, lineHeight: 21, includeFontPadding: false },
  mrp: { fontFamily: APP_FONT.medium, fontSize: 13, lineHeight: 21, includeFontPadding: false },
});
