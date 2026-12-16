import Svg, { Path } from 'react-native-svg';
import { ProductTitleLayoutContext, PRODUCT_TITLE_FONT } from './ProductTitleLayout';
import { productBadge } from './badges/productBadge';
import { ProductStatusBadge } from './badges/ProductStatusBadge';
import { useContentText } from "../../../features/language/content/ContentText";
import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { memo, useContext, useLayoutEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MANAGED_FONT, APP_FONT } from '../../../theme/fonts';
import { FlavourPickerSheet } from '../../../components/FlavourPicker/FlavourPickerSheet';
import { useSharedValue, withTiming, ReduceMotion, Easing } from 'react-native-reanimated';
import { PRODUCT_BAND_TEXT_INSET, PRODUCT_CARD_BOTTOM_SPACE, PRODUCT_CARD_SIDE_INSET, ProductCardWidthContext, ProductCardSurfaceContext } from './ProductCardLayout';
import { NotchedProductGallery } from './image-area/NotchedProductGallery';
import { useShowProductShadow } from '../../../components/ProductImage';
import { CART_CONTROL_DURATION, CART_PREVIEW_TILE, PHOTO_HEIGHT_RATIO, PRODUCT_TILE_HEIGHT_RATIO, cartPreviewTileMetrics, notchedCardMetrics } from './image-area/notchedCardGeometry';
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
  imageAction?: 'plus' | 'add';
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
const amount = (value: number) => Number.isInteger(value) ? value.toLocaleString('en-IN') : value.toFixed(2);

// Rupee mark drawn from the brand SVG, cropped to the glyph and sized to the
// price: slightly taller than the numerals so it reads at the same weight.
function RupeeGlyph({ fontSize, color }: { fontSize: number; color: string }) {
  const height = fontSize * 0.85;
  return <Svg width={height * 0.706} height={height} viewBox="7.2 5.2 9.6 13.6" style={{ marginRight: 2 }} accessible={false}>
    <Path d="M12.2485 9.49665C12.2485 7.97915 11.0178 6.74936 9.49972 6.75L7.99829 6.75C7.58408 6.75 7.24829 6.41421 7.24829 6C7.24829 5.58579 7.58408 5.25 7.99829 5.25L9.49909 5.25C11.8451 5.24918 13.7485 7.15004 13.7485 9.49665V9.49909C13.7485 11.7451 12.0065 13.5839 9.79935 13.7378L13.5313 17.4697C13.8242 17.7626 13.8242 18.2374 13.5313 18.5303C13.2384 18.8232 12.7635 18.8232 12.4706 18.5303L7.46877 13.5285C7.25428 13.314 7.19011 12.9914 7.30619 12.7112C7.42228 12.4309 7.69576 12.2482 7.9991 12.2482H9.50072C11.0185 12.2474 12.2485 11.017 12.2485 9.49909V9.49665Z" fill={color} />
    <Path d="M7.24805 6.00293C7.24805 5.58872 7.58383 5.25293 7.99805 5.25293H16.0013C16.4155 5.25293 16.7513 5.58872 16.7513 6.00293C16.7513 6.41714 16.4155 6.75293 16.0013 6.75293H7.99805C7.58383 6.75293 7.24805 6.41714 7.24805 6.00293Z" fill={color} />
    <Path d="M7.24805 9.36426C7.24805 8.95004 7.58383 8.61426 7.99805 8.61426H16.0013C16.4155 8.61426 16.7513 8.95004 16.7513 9.36426C16.7513 9.77847 16.4155 10.1143 16.0013 10.1143H7.99805C7.58383 10.1143 7.24805 9.77847 7.24805 9.36426Z" fill={color} />
  </Svg>;
}

function ProductCardViewImpl({ product, widthClassName = 'w-[32%]', showImage = true, compact = false, cartPreview = true, imageAction = 'plus', onDark = false, onPress, onAdd, estimatedMinutes, categoryWindows, isAvailable, availabilityLabel }: Props) {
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
  const badge = productBadge(product.freshnessTag);
  // A configured status label takes priority over the promotional OFF ribbon.
  const discount = badge ? undefined : discountPercentLabel(price, originalPrice);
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
  const surface = useContext(ProductCardSurfaceContext);
  const premium = surface === 'premium';
  const band = surface === 'band' || premium;
  const titleLayout = useContext(ProductTitleLayoutContext);
  const titleLines = titleLayout?.lines ?? 2;
  const [measuredWidth, setImageWidth] = useState(0);
  const imageWidth = knownWidth === undefined ? measuredWidth : Math.max(1, knownWidth - PRODUCT_CARD_SIDE_INSET * 2);
  const metrics = notchedCardMetrics(imageWidth || 120);
  const tile = cartPreviewTileMetrics(imageWidth || 98);
  const expanded = isAvailable && quantity > 0 && !chooseOptions;
  // ADD sits in the price row at the right (about half the card wide), then
  // the stepper. With a choice of packs/flavours it says "N options" under ADD.
  const addWidth = cartPreview ? imageAction === 'add' ? Math.max(70, Math.round((imageWidth || 120) * 0.64)) : tile.add : Math.round(Math.max(60, (imageWidth || 120) * 0.5));
  const stepperWidth = cartPreview ? Math.min(84, Math.max(44, (imageWidth || 98) - 14)) : Math.max(84, addWidth);
  const optionCount = chooseOptions ? Math.max(additionalSizeCount + 1, product.options?.length ?? 0) : 0;
  const optionsLabel = optionCount > 1 ? translateUI('ui.product_card_options', { value1: optionCount }, '{value1} options') : undefined;
  const mrp = originalPrice != null && originalPrice > price ? originalPrice : undefined;
  const buttonWidth = useSharedValue(expanded ? stepperWidth : addWidth);
  useLayoutEffect(() => {
    buttonWidth.value = withTiming(expanded ? stepperWidth : addWidth, { duration: CART_CONTROL_DURATION, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
  }, [expanded, stepperWidth, addWidth, buttonWidth]);

  const cartControl = (
    <ProductCardCartControl iconOnly={cartPreview && imageAction === 'plus'} outlined={imageAction === 'add'} iconRadius={cartPreview && imageAction === 'plus' ? tile.addRadius : undefined} disabled={!isAvailable} name={displayName} quantity={quantity} chooseOptions={chooseOptions} compact={compact} addWidth={addWidth} pillWidth={stepperWidth} animatedWidth={buttonWidth} optionsLabel={cartPreview && imageAction === 'plus' ? undefined : optionsLabel}
      onAdd={() => {
        if (!isAvailable) return;
        if (chooseOptions) { onAdd?.(); return; }
        addToCart({ isAvailable, id: lineId, productId: id, category: product.categoryLabel, variantId: product.defaultVariantId, cutSize, name, weight, price, originalPrice, storeId: storeId ?? '', storeName, imageUrl });
      }}
      onIncrement={() => { if (isAvailable) incrementItem(lineId); }} onDecrement={() => decrementItem(lineId)} />
  );

  const ink = onDark ? 'text-white' : 'text-[#1A1A1A]';
  const muted = onDark ? 'text-white/70' : 'text-[#6B6F76]';
  // ₹199 then the struck MRP number (no symbol), as in the reference card.
  const priceRow = <View className={band?undefined:'flex-row items-center gap-1.5'} style={band?cardText.bandPriceRow:undefined}
    accessible accessibilityLabel={mrp != null ? `₹${amount(price)}, MRP ₹${amount(mrp)}` : `₹${amount(price)}`}>
    <View className="flex-row items-center">
      <RupeeGlyph fontSize={band ? 16 : cardText.price.fontSize} color={onDark ? '#FFFFFF' : '#1A1A1A'} />
      <Text numberOfLines={1} style={[cardText.price, band && cardText.bandPrice]} className={ink}>{amount(price)}</Text>
    </View>
    {mrp != null && <Text numberOfLines={1} style={[cardText.mrp, band && cardText.bandMrp]} className={`${band?'':'flex-shrink '}line-through ${muted}`}>{amount(mrp)}</Text>}
  </View>;
  return (
    <Pressable onPress={onPress} onLayout={event => titleLayout?.reportCardWidth(event.nativeEvent.layout.width - PRODUCT_CARD_SIDE_INSET * 2 - (band ? PRODUCT_BAND_TEXT_INSET * 2 : 0))} className={`${widthClassName} gap-0`}
      style={{ paddingHorizontal: PRODUCT_CARD_SIDE_INSET, paddingBottom: band ? 0 : PRODUCT_CARD_BOTTOM_SPACE }}>
      {/* Photo in a soft grey rounded box, product centred; discount badge
          tucked into the top-left corner. */}
      {showImage && (
        <View testID={`product-image-${id}`} className={`relative w-full overflow-hidden rounded-[18px] ${onDark ? 'bg-white/10' : band ? 'bg-white' : 'bg-[#F6F7F9]'}`}
          style={{ aspectRatio: cartPreview ? 1 / PRODUCT_TILE_HEIGHT_RATIO : 1 / PHOTO_HEIGHT_RATIO, ...(cartPreview ? { borderWidth: 1, borderColor: CART_PREVIEW_TILE.border, borderRadius: tile.radius, borderCurve: 'continuous', backgroundColor: CART_PREVIEW_TILE.background } : {}), ...(band ? { borderWidth: 0, borderRadius: 0 } : {}) }}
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
          {badge && <ProductStatusBadge badge={badge} cardWidth={imageWidth || 120} />}
          {discount && discount !== '<1' ? (
            <View pointerEvents="none" accessible accessibilityLabel={translateUI('ui.card_discount', { value1: discount }, '{value1}% off')}
              className="absolute left-0 top-0 items-center" style={{ width: BADGE_W, height: BADGE_H + BADGE_ZIG, paddingTop: 5 }}>
              <Svg width={BADGE_W} height={BADGE_H + BADGE_ZIG} style={{ position: 'absolute', left: 0, top: 0 }}>
                <Path d={BADGE_PATH} fill={DISCOUNT_BADGE} />
              </Svg>
              <Text className="text-[12.5px] font-extrabold leading-[14px] text-white">{discount}%</Text>
              <Text className="text-[11.5px] font-extrabold leading-[13px] text-white">OFF</Text>
            </View>
          ) : null}
          {typeof isVeg === 'boolean' && <View pointerEvents="none" accessible accessibilityLabel={isVeg ? translateUI("ui.9d3f65348b248007", undefined, "Vegetarian") : translateUI("ui.df42d91d647a1c1c", undefined, "Non-vegetarian")} className="absolute right-2 top-2 rounded-[3px] border bg-white p-0.5" style={{ borderColor: isVeg ? '#00A650' : '#E23744', top: badge ? 34 : 8 }}>
            <View className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: isVeg ? '#00A650' : '#E23744' }} />
          </View>}
        </View>
      )}

      {/* Name and pack size; then MRP over price with ADD at the right.
          Section-wide title height keeps neighbouring details aligned.
          Extra notes go under the price. */}
      <View className={band ? undefined : cartPreview ? 'px-0.5 pt-2' : 'px-0.5 pt-2.5'} style={band ? { paddingHorizontal: PRODUCT_BAND_TEXT_INSET + 2, paddingTop: 8, paddingBottom: 10 } : undefined}>
        {band ? <Text testID={`band-product-title-${id}`} style={cardText.bandName} numberOfLines={2} ellipsizeMode="tail">{displayName}</Text> : <Text style={[cartPreview ? cardText.tileName : cardText.name, { height: titleLines * (cartPreview ? 17.5 : 18) }, premium && { fontFamily: MANAGED_FONT.semibold, fontSize: 13.5 }]} className={onDark ? 'text-white' : cartPreview ? 'text-[#1A1A1A]' : 'text-[#1E2026]'} numberOfLines={2} ellipsizeMode="tail">{displayName}</Text>}
        {band?<View style={cardText.bandPackRow}>
          <Text numberOfLines={1} style={cardText.bandWeight}>{weight.trim()}</Text>
          {stockStatus?<Text numberOfLines={1} style={cardText.bandStock}>{stockStatus}</Text>:null}
        </View>:
        <Text numberOfLines={1} ellipsizeMode="tail" style={[cartPreview ? cardText.tileWeight : cardText.weight, band && cardText.bandWeight, premium && { fontFamily: MANAGED_FONT.medium }]} className={`${band ? 'mt-1' : cartPreview ? 'mt-1' : 'mt-2'} ${onDark ? 'text-white/75' : 'text-[#86898F]'}`}
          accessibilityLabel={weight.trim() && additionalSizeCount > 0 ? translateUI("ui.fde5aa8899a6cfe3", {value1: weight, value2: additionalSizeCount, value3: additionalSizeCount === 1 ? 'size' : 'sizes'}, "{value1}, {value2} more {value3}") : weight}>{weight.trim()}</Text>}
        {cartPreview ? (
          // Tile card: price, then the struck MRP beside it on one line.
          <View className="mt-1">{priceRow}</View>
        ) : <View className="mt-1.5 flex-row items-center justify-between gap-1">
          <View className="min-w-0 flex-shrink">{priceRow}</View>
          {cartControl}
        </View>}
        {product.slotDelivery === 'required' ? <View className="mt-1.5"><SlotDeliveryTag onDark={onDark} /></View> : null}
        {!band&&stockStatus ? <Text className="mt-1 text-[11px] font-semibold leading-[15px]" style={{ color: onDark ? '#FFB4AB' : '#D92D20' }}>{stockStatus}</Text> : null}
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
  name: { ...PRODUCT_TITLE_FONT, lineHeight: 18 },
  bandName: { fontFamily: APP_FONT.semibold, fontSize: 15, lineHeight: 19, height:38, letterSpacing: -0.2, color: '#1E2026', includeFontPadding: false },
  bandPackRow:{flexDirection:'row',alignItems:'center',gap:4,marginTop:6,height:18},
  bandWeight: { fontFamily:APP_FONT.regular,fontSize: 13, lineHeight: 18, color: '#8A8D93',flexShrink:1 },
  bandStock:{fontFamily:APP_FONT.semibold,fontSize:10,lineHeight:15,color:'#D92D20',flexShrink:1},
  bandPriceRow:{flexDirection:'row',alignItems:'baseline',flexWrap:'wrap',columnGap:5,marginTop:6,minHeight:42},
  bandPrice:{fontSize:16,lineHeight:21},
  bandMrp:{fontSize:14,lineHeight:21,flexShrink:0,color:'#8A8D93'},
  weight: { fontFamily: APP_FONT.regular, fontSize: 13, lineHeight: 18, height: 18, includeFontPadding: false },
  // Tile card text, measured from the reference (2-line name, grey size,
  // price with the struck MRP beside it). Fixed heights keep rows aligned.
  tileName: { ...PRODUCT_TITLE_FONT, lineHeight: 17.5 },
  tileWeight: { fontFamily: APP_FONT.regular, fontSize: 13, lineHeight: 17, height: 17, includeFontPadding: false },
  price: { fontFamily: APP_FONT.bold, fontSize: 16, lineHeight: 21, includeFontPadding: false },
  mrp: { fontFamily: APP_FONT.regular, fontSize: 14, lineHeight: 21, includeFontPadding: false },
});
