import { useContentText } from '../../features/language/content/ContentText';
import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
// Plain content block, not its own scroller — ProductDetailSheet.tsx owns one
// Animated.ScrollView for the whole card (hero image + this block scroll
// together, and that scroll offset is what drives the card's grow-to-full-
// screen animation), this just renders what sits inside it below the image.
// Every row here only renders when the product actually has the field set
// (Product's own note in types.ts).
//
// Separately-boxed white rounded cards on a gray canvas — per an explicit
// reference image (title/variants block, then each other section, as its
// own white rounded card with visible gray gutter between them, not one
// continuous white sheet with hairline dividers). SellerDetailsCard and
// SimilarProductsRow still own their own files/logic (collapse state,
// product grid); this file just wraps each in the shared white-card shell
// rather than duplicating that chrome into both of them.
//
// Title only (font-medium, not bold — deliberately quieter than an earlier
// bold treatment) — no description line anymore, per an explicit ask to
// keep every card's header to just the name, consistently. Pack-size
// chips (sizeOptions — UI selection only, see Product's own note on why
// it doesn't change the price below it), price — with a centered vertical
// divider + "MRP ₹X" (strikethrough only on the number, not the "MRP"
// label) when there's an originalPrice. replacementPolicy still exists on
// Product but no longer renders anywhere in this sheet. The breadcrumb row
// was removed per an earlier explicit ask.

import { ChevronRightIcon } from '@hugeicons/core-free-icons';
import { Pressable, View } from 'react-native';
import { stockLabel } from '../stockLabel';
import { ProductPriceRow } from '../ProductPriceRow';
import { APP_FONT } from '../../theme/fonts';
import { AppImage as Image } from '../AppImage';
import { AppIcon } from '../AppIcon';
import { colors } from '../../theme/tokens';
import { PLACEHOLDER_IMAGE_URI } from '../../theme/placeholderImage';
import { ProductVariantOptions } from './ProductVariantOptions';
import { ProductCutOptions } from './ProductCutOptions';
import { ProductFlavourOptions } from './ProductFlavourOptions';
import { flavourAvailableQuantity } from '../FlavourPicker/flavourStock';
import { flavourPrice } from '../FlavourPicker/flavourPricing';
import { flavourChoices } from './flavourSelection';
import { ProductServingOptions } from './ProductServingOptions';
import { ProductPreorderOptions } from './ProductPreorderOptions';
import type { CartPreorder } from '../../store/preorder';
import { requiresChickenCut, type CutSize, type Serving } from '../../store/cartIdentity';
import { SellerDetailsCard } from './SellerDetailsCard';
import { SimilarProductsRow } from './SimilarProductsRow';
import { ProductServiceHighlights } from './ProductServiceHighlights';
import type { Product } from '../../screens/home/products/types';
import { useDeliveryWindow } from '../../api/deliverySettings';
import { formatWindow, productDeliveryCategories } from '../../utils/deliveryWindow';

interface Props {
  product: Product;
  // Real variant selection, lifted to ProductDetailSheet.tsx's own Card so
  // ProductDetailFooter (a sibling, not a child of this component) can
  // read the same pick — see that file's own note. Both undefined when the
  // product has 0-1 real variants; this component falls back to the plain
  // single weight/price display in that case, same as before this prop
  // existed.
  selectedVariantId?: string;
  onSelectVariant?: (id: string) => void;
  // Opens a tapped similar product (in the same detail page).
  onSelectProduct?: (product: Product) => void;
  // Opens the seller's store page from the store row.
  onOpenStore?: () => void;
  // Chicken cut size, lifted to the sheet like the variant (the footer adds it).
  selectedCut?: CutSize;
  onSelectCut?: (cut: CutSize) => void;
  // Flavour, lifted to the sheet like the variant (the footer adds it).
  selectedOptionId?: string;
  onSelectOption?: (id: string) => void;
  // Chilled / room temperature, lifted to the sheet (the footer adds it).
  selectedServing?: Serving;
  onSelectServing?: (serving: Serving) => void;
  // Pre-order day + slot, lifted to the sheet (the footer adds it).
  preorder?: CartPreorder;
  onSelectPreorder?: (preorder: CartPreorder | undefined) => void;
}

export function ProductDetailInfo({ product, selectedVariantId, onSelectVariant, selectedCut, onSelectCut, selectedOptionId, onSelectOption, selectedServing, onSelectServing, preorder, onSelectPreorder, onSelectProduct, onOpenStore }: Props) {
  useLanguageRender();
  const { name, localName, weight, storeName, sellerDetails } = product;
  const displayName = useContentText('product', product.id, 'name', name);
  const deliveryWindow = useDeliveryWindow(productDeliveryCategories(product));
  const option = product.options?.find(o => o.id === selectedOptionId);
  const { price, originalPrice, unitPriceLabel } = flavourPrice(product, option);
  const variants = product.variants?.map(v => ({ ...v, ...flavourPrice(product, option, v) }));
  const hasRealVariants = variants && variants.length > 1;
  const selectedVariant = hasRealVariants ? variants!.find((v) => v.id === selectedVariantId) ?? variants![0] : undefined;
  const lowStock = stockLabel(flavourAvailableQuantity(product, option, selectedVariant), product.isAvailable !== false && option?.isAvailable !== false);
  const displayPrice = selectedVariant?.price ?? price;
  const displayOriginalPrice = selectedVariant ? selectedVariant.originalPrice : originalPrice;

  // With no option pickers between them, the size line hugs the title with
  // the same 4px gap it has above the price (card gap-3 minus -mt-2).
  const hasOptions = hasRealVariants || !!(requiresChickenCut(product) && onSelectCut)
    || !!(product.options?.length && onSelectOption) || !!(product.preorder && onSelectPreorder)
    || !!(product.servingOptions?.length && onSelectServing);

  // "Frozen · 100g": the size is the selected pack's when there are several.
  const detailLine = [product.categoryLabel, selectedVariant?.label ?? weight].filter(Boolean).join(' • ');

  return (
    <View className="gap-3 bg-[#f6f6f6] px-3 pb-4 pt-3">
      <View className="gap-3 rounded-2xl bg-[#FFFFFF] px-4 py-4">
        <View className="flex-row items-start justify-between gap-3">
          <Text className="flex-1 text-[22px] leading-[28px] text-[#1A1A1A]" style={{ fontFamily: APP_FONT.bold }}>
            {displayName}
            {localName ? translateUI("ui.65de8fe2269137fb", {value1: localName}, " ({value1})") : ''}
          </Text>
        </View>

        {/* Category and the selected pack's size, then its live price. */}
        {detailLine ? <Text numberOfLines={1} className="-mt-1.5 text-[15px] leading-[20px] text-[#6B6F76]" style={{ fontFamily: APP_FONT.medium }}>{detailLine}</Text> : null}
        <View className="-mt-1 gap-1">
          <ProductPriceRow price={displayPrice} originalPrice={displayOriginalPrice} size={22} discountStyle="pill" />
          {(selectedVariant?.unitPriceLabel ?? unitPriceLabel) ? (
            <Text className="text-[13px] text-ink/70">{selectedVariant?.unitPriceLabel ?? unitPriceLabel}</Text>
          ) : null}
        </View>

        {/* Type first: it decides which sizes are sold. */}
        {product.options?.length && onSelectOption ? (
          <ProductFlavourOptions options={flavourChoices(product)} availableQuantity={hasRealVariants ? selectedVariant?.availableQuantity : product.availableQuantity} selectedId={selectedOptionId} onSelect={onSelectOption} />
        ) : null}

        {/* Pack cards only when there is more than one size. */}
        {hasRealVariants ? (
          <ProductVariantOptions
            variants={variants!}
            imageUrl={product.imageUrl}
            deliveryLabel={product.preorder ? 'Pre-order' : formatWindow(deliveryWindow)}
            selectedId={selectedVariantId ?? variants![0]!.id}
            onSelect={(id) => onSelectVariant?.(id)}
          />
        ) : null}

        {requiresChickenCut(product) && !hasRealVariants && lowStock ? <View>
          {lowStock ? <Text className="mt-1 text-[11px] font-semibold leading-[16px] text-[#8A8F98]">{lowStock}</Text> : null}
        </View> : null}
        {requiresChickenCut(product) && onSelectCut ? (
          <ProductCutOptions selected={selectedCut} onSelect={onSelectCut} bulkMinKg={product.bulkMinKg} />
        ) : null}

        {product.preorder && onSelectPreorder ? (
          <ProductPreorderOptions unitLabel={variants?.find(v => v.id === selectedVariantId)?.label ?? weight} minQty={product.preorder.minQty} leadDays={product.preorder.leadDays} value={preorder} onChange={onSelectPreorder} />
        ) : null}

        {product.servingOptions?.length && onSelectServing ? (
          <ProductServingOptions options={product.servingOptions} selected={selectedServing} onSelect={onSelectServing} />
        ) : null}

        {!hasRealVariants && !requiresChickenCut(product) && lowStock ? <View className={hasOptions ? '' : '-mt-2'}>
          <Text className="text-[11px] font-semibold leading-[16px] text-[#8A8F98]">{lowStock}</Text>
        </View> : null}

        {storeName && (
          <>
            <View className="h-px bg-mist" />
            <Pressable
              onPress={onOpenStore}
              disabled={!onOpenStore}
              accessibilityRole="button"
              accessibilityLabel={translateUI("ui.cc75f78fe4c305cc", {value1: storeName}, "Explore all products from {value1}")}
              className="flex-row items-center gap-3 active:opacity-70"
            >
              <Image source={{ uri: product.storePhotoUrl || PLACEHOLDER_IMAGE_URI }} className="h-10 w-10 rounded-xl" resizeMode="cover" />
              <View className="flex-1">
                <Text className="text-[15px] font-semibold text-ink">{storeName}</Text>
                <Text className="text-[13px] text-ink/50 font-medium mt-0.5">{translateUI("ui.6d1bcd79f8f497cb", undefined, "Explore all products")}</Text>
              </View>
              <AppIcon icon={ChevronRightIcon} size={16} color={colors.ink} />
            </Pressable>
          </>
        )}
      </View>

      <ProductServiceHighlights />

      {sellerDetails && (
        <View className="overflow-hidden rounded-2xl bg-white">
          <SellerDetailsCard sellerDetails={sellerDetails} />
        </View>
      )}

      <View className="-mx-3">
        <SimilarProductsRow product={product} onSelect={onSelectProduct} />
      </View>
    </View>
  );
}
