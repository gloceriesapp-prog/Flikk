import { ProductTitleLayoutContext, PRODUCT_TITLE_FONT } from './ProductTitleLayout';
import { productBadge } from './badges/productBadge';
import { DiscountBadge } from './badges/DiscountBadge';
import { ProductTagStrip } from './badges/ProductTagStrip';
import { useContentText } from "../../../features/language/content/ContentText";
import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { memo, useContext, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MANAGED_FONT, APP_FONT } from '../../../theme/fonts';
import { FlavourPickerSheet } from '../../../components/FlavourPicker/FlavourPickerSheet';
import { useSharedValue, withTiming, ReduceMotion, Easing } from 'react-native-reanimated';
import { DESIGN_CARD_FRAME, SLIDE_CARD_FRAME, SLIDE_PHOTO_RATIO, PRODUCT_BAND_TEXT_INSET, PRODUCT_CARD_BOTTOM_SPACE, PRODUCT_CARD_SIDE_INSET, ProductCardWidthContext, ProductCardSurfaceContext } from './ProductCardLayout';
import { NotchedProductGallery } from './image-area/NotchedProductGallery';
import { useShowProductShadow } from '../../../components/ProductImage';
import { CART_CONTROL_DURATION, CART_PREVIEW_TILE, PHOTO_HEIGHT_RATIO, PRODUCT_TILE_HEIGHT_RATIO, cartPreviewTileMetrics, notchedCardMetrics } from './image-area/notchedCardGeometry';
import { stockLabel } from '../../../components/stockLabel';
import { ProductCardCartControl } from './ProductCardCartControl';
import { actionColors } from '../../../theme/tokens';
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

// Price formatting helper.
const amount = (value: number) => Number.isInteger(value) ? value.toLocaleString('en-IN') : value.toFixed(2);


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
  // The tag sits in a strip at the foot of the card, so the OFF ribbon keeps the photo corner.
  const discount = discountPercentLabel(price, originalPrice);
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
  const slide = surface === 'slide';
  const band = surface === 'band' || premium || slide;
  const design = surface === 'design';
  const titleLayout = useContext(ProductTitleLayoutContext);
  const titleLines = titleLayout?.lines ?? 2;
  const [measuredWidth, setImageWidth] = useState(0);
  const imageWidth = knownWidth === undefined ? measuredWidth : Math.max(1, knownWidth - (design ? DESIGN_CARD_FRAME : PRODUCT_CARD_SIDE_INSET) * 2);
  const metrics = notchedCardMetrics(imageWidth || 120);
  const tile = cartPreviewTileMetrics(imageWidth || 98);
  const photoHeight = slide ? Math.round((imageWidth || 98) * SLIDE_PHOTO_RATIO) : tile.height;
  const expanded = isAvailable && quantity > 0 && !chooseOptions;
  // ADD sits in the price row at the right (about half the card wide), then
  // the stepper. With a choice of packs/flavours it says "N options" under ADD.
  const addWidth = cartPreview ? imageAction === 'add' ? Math.max(70, Math.round((imageWidth || 120) * 0.64)) : tile.add : Math.round(Math.max(60, (imageWidth || 120) * 0.5));
  const stepperWidth = cartPreview ? Math.min(84, Math.max(44, (imageWidth || 98) - 14)) : Math.max(84, addWidth);
  const optionCount = chooseOptions ? Math.max(additionalSizeCount + 1, product.options?.length ?? 0) : 0;
  const optionsLabel = optionCount > 1 ? translateUI('ui.product_card_options', { value1: optionCount }, '{value1} options') : undefined;
  const mrp = originalPrice != null && originalPrice > price ? originalPrice : undefined;
  const targetWidth = expanded ? stepperWidth : addWidth;
  const buttonWidth = useSharedValue(targetWidth);
  const lastProductId = useRef(id);
  const lastExpanded = useRef(expanded);
  useLayoutEffect(() => {
    // Snap synchronously on mount, cell recycle, or width changes; animate
    // only when the customer expands/collapses the same product's stepper.
    if (lastProductId.current !== id) {
      lastProductId.current = id;
      lastExpanded.current = expanded;
      buttonWidth.value = targetWidth;
    } else if (lastExpanded.current !== expanded) {
      lastExpanded.current = expanded;
      buttonWidth.value = withTiming(targetWidth, { duration: CART_CONTROL_DURATION, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
    } else {
      buttonWidth.value = targetWidth;
    }
  }, [id, expanded, targetWidth, buttonWidth]);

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
  const priceRow = <View className={band?undefined:'flex-row items-center gap-1.5'} style={band?[cardText.bandPriceRow, slide && { marginTop: 4 }]:undefined}
    accessible accessibilityLabel={mrp != null ? `₹${amount(price)}, MRP ₹${amount(mrp)}` : `₹${amount(price)}`}>
    {/* One text run keeps the currency and numerals on the same baseline,
        including when the customer increases the system text size. */}
    <Text numberOfLines={1} style={[cardText.price, band && cardText.bandPrice]} className={ink}>₹{amount(price)}</Text>
    {mrp != null && <Text numberOfLines={1} style={[cardText.mrp, band && cardText.bandMrp]} className={`${band?'':'flex-shrink '}line-through ${muted}`}>{amount(mrp)}</Text>}
  </View>;
  if (design) return (
    <Pressable testID={`design-card-${id}`} onPress={onPress} className={widthClassName} style={cardText.designCard}>
      {showImage && <View testID={`product-image-${id}`} style={cardText.designPhoto} onLayout={event => {
        if (knownWidth !== undefined) return;
        const width = event.nativeEvent?.layout?.width;
        if (width == null || !Number.isFinite(width) || width <= 0) return;
        setImageWidth(previous => Math.abs(previous - width) < 0.5 ? previous : width);
      }}>
        {imageWidth > 0 && <NotchedProductGallery images={photos} width={imageWidth} height={imageWidth} diameter={metrics.diameter} buttonWidth={buttonWidth} notched={false}
          showShadow={showShadow && photos[0] === imageUrl} resizeMode="contain" surfaceColor={DESIGN_PHOTO} photoTint="transparent" />}
        {/* The stepper is wide, so it takes the pill's corner while open. */}
        {discount && discount !== '<1' && !expanded ? <View pointerEvents="none" testID={`discount-badge-${id}`} accessible accessibilityLabel={translateUI('ui.card_discount', { value1: discount }, '{value1}% off')} style={cardText.designPill}>
          <Text style={cardText.designPillText}>−{discount}%</Text>
        </View> : null}
        <View style={cardText.designAdd}>{cartControl}</View>
        {typeof isVeg === 'boolean' && <View pointerEvents="none" accessible accessibilityLabel={isVeg ? translateUI("ui.9d3f65348b248007", undefined, "Vegetarian") : translateUI("ui.df42d91d647a1c1c", undefined, "Non-vegetarian")} className="absolute right-2 top-2 rounded-[3px] border bg-white p-0.5" style={{ borderColor: isVeg ? '#00A650' : '#E23744' }}>
          <View className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: isVeg ? '#00A650' : '#E23744' }} />
        </View>}
      </View>}
      <View style={cardText.designDetails}>
        <View style={cardText.designPriceRow} accessible accessibilityLabel={mrp != null ? `₹${amount(price)}, MRP ₹${amount(mrp)}` : `₹${amount(price)}`}>
          <Text numberOfLines={1} style={[cardText.designPrice, mrp != null && { color: actionColors.fill }]}>₹{amount(price)}</Text>
          {mrp != null && <Text numberOfLines={1} style={cardText.designMrp}>₹{amount(mrp)}</Text>}
        </View>
        <Text testID={`design-product-title-${id}`} style={cardText.designName} numberOfLines={3} ellipsizeMode="tail">
          {displayName} <Text style={cardText.designWeight}>{weight.trim().replace(/ /g, '\u00A0')}</Text>
        </Text>
        {stockStatus ? <Text numberOfLines={1} style={cardText.bandStock}>{stockStatus}</Text> : null}
        {product.slotDelivery === 'required' ? <View className="mt-1"><SlotDeliveryTag /></View> : null}
        {product.preorder ? <Text numberOfLines={1} style={cardText.designWeight}>{preorderMinimumLabel(product.preorder.minQty, product.weight)}</Text> : null}
        {badge && <ProductTagStrip badge={badge} />}
      </View>
    </Pressable>
  );
  return (
    <Pressable onPress={onPress} onLayout={event => titleLayout?.reportCardWidth(event.nativeEvent.layout.width - PRODUCT_CARD_SIDE_INSET * 2 - (band ? PRODUCT_BAND_TEXT_INSET * 2 : 0))} className={`${widthClassName} gap-0`}
      style={{ paddingHorizontal: slide ? SLIDE_CARD_FRAME : PRODUCT_CARD_SIDE_INSET, paddingTop: slide ? SLIDE_CARD_FRAME : 0, paddingBottom: band ? 0 : PRODUCT_CARD_BOTTOM_SPACE }}>
      {/* Photo in a soft grey rounded box, product centred; discount badge
          tucked into the top-left corner. */}
      {showImage && (
        <View testID={`product-image-${id}`} className={`relative w-full overflow-hidden rounded-[18px] ${onDark ? 'bg-white/10' : band ? 'bg-white' : 'bg-[#F6F7F9]'}`}
          style={{ aspectRatio: cartPreview ? 1 / PRODUCT_TILE_HEIGHT_RATIO : 1 / PHOTO_HEIGHT_RATIO, ...(cartPreview ? { borderWidth: 1, borderColor: CART_PREVIEW_TILE.border, borderRadius: tile.radius, borderCurve: 'continuous', backgroundColor: CART_PREVIEW_TILE.background } : {}), ...(band ? { borderWidth: 0, borderRadius: 0 } : {}),
            ...(slide ? { aspectRatio: 1 / SLIDE_PHOTO_RATIO, borderRadius: 12, backgroundColor: '#F6F7F9' } : {}) }}
          onLayout={event => {
            if (knownWidth !== undefined) return;
            const width = event.nativeEvent?.layout?.width;
            if (width == null || !Number.isFinite(width) || width <= 0) return;
            setImageWidth(previous => Math.abs(previous - width) < 0.5 ? previous : width);
          }}>
          {imageWidth > 0 && <NotchedProductGallery
            images={photos} width={imageWidth} height={cartPreview ? photoHeight : metrics.height}
            diameter={metrics.diameter} buttonWidth={buttonWidth} notched={false} showShadow={showShadow && photos[0] === imageUrl} resizeMode={cartPreview ? 'contain' : 'cover'} surfaceColor={slide ? '#F6F7F9' : cartPreview ? CART_PREVIEW_TILE.background : undefined} photoTint={cartPreview ? 'transparent' : undefined} />}
          {cartPreview && <View style={{ position: 'absolute', right: tile.right, bottom: tile.bottom }}>{cartControl}</View>}
          {discount && discount !== '<1' ? (
            <DiscountBadge
              discount={discount}
              testID={`discount-badge-${id}`}
              accessibilityLabel={translateUI('ui.card_discount', { value1: discount }, '{value1}% off')}
            />
          ) : null}
          {typeof isVeg === 'boolean' && <View pointerEvents="none" accessible accessibilityLabel={isVeg ? translateUI("ui.9d3f65348b248007", undefined, "Vegetarian") : translateUI("ui.df42d91d647a1c1c", undefined, "Non-vegetarian")} className="absolute right-2 top-2 rounded-[3px] border bg-white p-0.5" style={{ borderColor: isVeg ? '#00A650' : '#E23744', top: 8 }}>
            <View className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: isVeg ? '#00A650' : '#E23744' }} />
          </View>}
        </View>
      )}

      {/* Name and pack size; then MRP over price with ADD at the right.
          Section-wide title height keeps neighbouring details aligned.
          Extra notes go under the price. */}
      {slide ? <View style={cardText.slideDetails}>
        {priceRow}
        <Text testID={`band-product-title-${id}`} style={cardText.slideName} numberOfLines={2} ellipsizeMode="tail">{displayName}</Text>
        <View style={cardText.slidePackRow}>
          <Text numberOfLines={1} style={cardText.slideWeight}>{weight.trim()}</Text>
          {stockStatus ? <Text numberOfLines={1} style={cardText.bandStock}>{stockStatus}</Text> : null}
        </View>
        {product.slotDelivery === 'required' ? <View className="mt-1"><SlotDeliveryTag /></View> : null}
        {product.preorder ? <Text numberOfLines={1} style={cardText.slideWeight}>{preorderMinimumLabel(product.preorder.minQty, product.weight)}</Text> : null}
      </View> :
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
        {badge && <ProductTagStrip badge={badge} />}
      </View>}
    </Pressable>
  );
}

// Soft square behind the photo on the design card.
const DESIGN_PHOTO = '#F6F5F3';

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
  designCard: { flexGrow: 1, padding: DESIGN_CARD_FRAME, borderRadius: 22, borderCurve: 'continuous', backgroundColor: '#FFFFFF' },
  designPhoto: { width: '100%', aspectRatio: 1, borderRadius: 18, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: DESIGN_PHOTO },
  designAdd: { position: 'absolute', right: 6, bottom: 6 },
  designPill: { position: 'absolute', left: 6, bottom: 10, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, backgroundColor: actionColors.fill },
  designPillText: { fontFamily: APP_FONT.bold, fontSize: 11, lineHeight: 15, color: '#FFFFFF', includeFontPadding: false },
  designDetails: { paddingHorizontal: 5, paddingTop: 8, paddingBottom: 6 },
  designPriceRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 4 },
  designPrice: { fontFamily: APP_FONT.bold, fontSize: 17, lineHeight: 22, color: '#1A1A1A', includeFontPadding: false },
  designMrp: { fontFamily: APP_FONT.regular, fontSize: 13, lineHeight: 22, color: '#8A8D93', textDecorationLine: 'line-through', includeFontPadding: false },
  designName: { marginTop: 2, minHeight: 51, fontFamily: APP_FONT.regular, fontSize: 13, lineHeight: 17, color: '#1A1A1A', includeFontPadding: false },
  designWeight: { fontFamily: APP_FONT.regular, fontSize: 13, lineHeight: 17, color: '#8A8D93' },
  name: { ...PRODUCT_TITLE_FONT, lineHeight: 18 },
  bandName: { fontFamily: APP_FONT.semibold, fontSize: 15, lineHeight: 19, height:38, letterSpacing: -0.2, color: '#1E2026', includeFontPadding: false },
  bandPackRow:{flexDirection:'row',alignItems:'center',gap:4,marginTop:6,height:18},
  bandWeight: { fontFamily:APP_FONT.regular,fontSize: 13, lineHeight: 18, color: '#8A8D93',flexShrink:1 },
  bandStock:{fontFamily:APP_FONT.semibold,fontSize:10,lineHeight:15,color:'#D92D20',flexShrink:1},
  bandPriceRow:{flexDirection:'row',alignItems:'baseline',flexWrap:'wrap',columnGap:5,marginTop:6,minHeight:21},
  bandPrice:{fontSize:16,lineHeight:21},
  slideDetails:{paddingHorizontal:5,paddingTop:2,paddingBottom:8},
  slideName:{fontFamily:APP_FONT.medium,fontSize:13,lineHeight:16,minHeight:32,marginTop:2,color:'#1E2026',includeFontPadding:false},
  slidePackRow:{flexDirection:'row',alignItems:'center',gap:4,marginTop:2},
  slideWeight:{fontFamily:APP_FONT.regular,fontSize:12,lineHeight:16,color:'#8A8D93',flexShrink:1},
  bandMrp:{fontSize:14,lineHeight:21,flexShrink:0,color:'#8A8D93'},
  weight: { fontFamily: APP_FONT.regular, fontSize: 13, lineHeight: 18, height: 18, includeFontPadding: false },
  // Tile card text, measured from the reference (2-line name, grey size,
  // price with the struck MRP beside it). Fixed heights keep rows aligned.
  tileName: { ...PRODUCT_TITLE_FONT, lineHeight: 17.5 },
  tileWeight: { fontFamily: APP_FONT.regular, fontSize: 13, lineHeight: 17, height: 17, includeFontPadding: false },
  price: { fontFamily: APP_FONT.bold, fontSize: 16, lineHeight: 21, includeFontPadding: false },
  mrp: { fontFamily: APP_FONT.regular, fontSize: 14, lineHeight: 21, includeFontPadding: false },
});
