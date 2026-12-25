import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
import { useProductAvailability } from '../../screens/home/products/useProductAvailability';

import {
  MinusSignIcon,
  PlusSignIcon,
} from '@hugeicons/core-free-icons';

import { HugeiconsIcon } from '@hugeicons/react-native';
import { Pressable, View } from 'react-native';
import { useState } from 'react';
import { PreorderQuantitySelector } from './PreorderQuantitySelector';

import { canAddFlavourPack } from '../FlavourPicker/flavourStock';
import { flavourPrice } from '../FlavourPicker/flavourPricing';
import { ProductPriceRow } from '../ProductPriceRow';
import { discountPercentLabel } from '../priceComparison';
import { APP_FONT } from '../../theme/fonts';
import { AppIcon } from '../AppIcon';

import { useCartStore } from '../../store/useCartStore';
import { addToCart } from '../../store/addToCart';
import { requiresChickenCut, CUT_SIZE_LABEL, SERVING_LABEL, cartLineId, type CutSize, type Serving } from '../../store/cartIdentity';
import type { CartPreorder } from '../../store/preorder';
import { preorderMinimumLabel } from '../../store/preorderQuantity';

import type { Product, ProductOption } from '../../screens/home/products/types';
import { actionColors } from '../../theme/tokens';

const BAR_COLOR = actionColors.fill;

interface Props {
  product: Product;

  selectedVariant?: {
    isAvailable?: boolean;
    unavailableReason?: Product['unavailableReason'];
    id: string;
    label: string;
    price: number;
    originalPrice?: number;
    availableQuantity?: number;
  };
  // Chosen chicken cut (ProductCutOptions); a separate cart line per cut.
  cutSize?: CutSize;
  // Chosen flavour (ProductFlavourOptions); a separate cart line per flavour.
  option?: ProductOption;
  // Chilled / room temperature (ProductServingOptions); set only when the
  // product offers both, a separate cart line each.
  serving?: Serving;
  // Pre-order products: the chosen day + slot; none picked = can't add yet.
  preorder?: CartPreorder;
}

export function ProductDetailFooter({
  product,
  selectedVariant,
  cutSize,
  option,
  serving,
  preorder,
}: Props) {
  useLanguageRender();
  const availability = useProductAvailability(product);

  const {
    name,
    storeId,
    storeName,
    imageUrl,
  } = product;

  const variantId =
    selectedVariant?.id ?? product.defaultVariantId;

  const id = cartLineId(product.id, variantId, cutSize, option?.id, serving);
  // No added option means the original product. Real flavours must be in stock.
  const needsFlavour = option ? !option.isAvailable : !!product.mainSoldOut;
  const needsCut = !!requiresChickenCut(product) && !cutSize;

  const weight =
    selectedVariant?.label ?? product.weight;

  const { price, originalPrice } = flavourPrice(product, option, selectedVariant);
  const selectionLabel = [weight, cutSize ? CUT_SIZE_LABEL[cutSize] : null, option?.name,
    serving ? SERVING_LABEL[serving] : null, product.preorder ? preorderMinimumLabel(product.preorder.minQty, weight) : null]
    .filter(Boolean).join(' · ');

  const quantity = useCartStore(
    (state) =>
      state.items.find((item) => item.id === id)?.quantity ?? 0
  );

  const minimum = product.preorder?.minQty ?? 1;
  const [selection, setSelection] = useState({ id, count: minimum });
  const count = selection.id === id ? Math.max(minimum, selection.count) : minimum;
  const stockPack = { id: variantId, availableQuantity: selectedVariant?.availableQuantity ?? product.availableQuantity };
  const needed = quantity === 0 && product.preorder ? count : 1;
  const canAdd = useCartStore(state => !needsCut && quantity + needed <= 999 && canAddFlavourPack(product, option, stockPack, state.items, needed));
  const canIncrease = useCartStore(state => count < 999 && canAddFlavourPack(product, option, stockPack, state.items, count + 1));
  const multiplier = product.preorder ? (quantity || count) : 1;
  const totalPrice = Math.round(price * multiplier * 100) / 100;
  const totalOriginalPrice = originalPrice == null ? undefined : Math.round(originalPrice * multiplier * 100) / 100;
  const discount = discountPercentLabel(totalPrice, totalOriginalPrice);

  const incrementItem = useCartStore(
    (state) => state.incrementItem
  );

  const decrementItem = useCartStore(
    (state) => state.decrementItem
  );

  const unavailableLabel = selectedVariant?.isAvailable === false
    ? (selectedVariant.unavailableReason === 'stock_unconfirmed' ? 'Stock updating' : 'Out of stock')
    : availability.label ?? (needsFlavour ? 'Out of stock' : undefined);

  return (
    <View>
      {!unavailableLabel && product.preorder && quantity === 0 ? <PreorderQuantitySelector count={count} minimum={minimum} unit={weight}
        canIncrease={canIncrease} onChange={(next) => setSelection({ id, count: next })} /> : null}
    <View className="flex-row items-center justify-between px-5 pb-1 pt-3.5">
      {/* LEFT — price and MRP, then "100g • 14% OFF". */}
      <View className="flex-shrink" style={{ flex: 1, paddingRight: 12 }}>
        <ProductPriceRow price={totalPrice} originalPrice={totalOriginalPrice} size={21} showDiscount={false} />
        <Text numberOfLines={2} className="mt-0.5 text-[14px] leading-[19px] text-[#6B6F76]" style={{ fontFamily: APP_FONT.medium }}>
          {selectionLabel}
          {discount ? <Text className="text-[#2E9E5B]" style={{ fontFamily: APP_FONT.bold }}>{selectionLabel ? '  •  ' : ''}{translateUI('ui.discount_pill', { value1: discount }, '{value1}% OFF')}</Text> : null}
        </Text>
        {product.preorder ? <Text className="mt-0.5 text-[11px] font-medium text-ink/50">
          {translateUI("ui.8c50ad8af5c73881", {value1: quantity || count, value2: weight}, "Total for {value1} × {value2} · incl. taxes")}
        </Text> : null}
      </View>

      {/* RIGHT */}
      {unavailableLabel ? (
        <Text className="text-right text-[14px] font-semibold text-[#B42318]">{unavailableLabel}</Text>
      ) : needsCut ? (
        <View accessibilityLabel="Choose a cut size to add chicken" className="h-[52px] min-w-[150px] items-center justify-center rounded-[14px] bg-[#E5E7EB] px-5">
          <Text className="text-[13px] font-semibold text-ink/50">Choose cut size</Text>
        </View>
      ) : quantity === 0 && product.preorder && !preorder ? (
        /* PRE-ORDER: day + slot first */
        <View className="h-[52px] min-w-[150px] items-center justify-center rounded-[14px] bg-[#E5E7EB] px-5">
          <Text className="text-[13px] font-semibold text-ink/50">{translateUI("ui.a6a7b59055fca103", undefined, "Pick day & slot")}</Text>
        </View>
      ) : quantity === 0 ? (
        /* ADD TO CART */
        <Pressable disabled={!canAdd}
          onPress={() =>
            addToCart({
              isAvailable: availability.isAvailable,
              id,
              productId: product.id, category: product.categoryLabel,
              variantId,
              cutSize,
              optionId: option?.id,
              optionName: option?.name,
              serving,
              name,
              weight,
              price,
              originalPrice,
              storeId: storeId ?? '',
              storeName,
              imageUrl: option?.imageUrl ?? imageUrl,
              preorderMinQty: product.preorder?.minQty,
            }, product.preorder ? preorder : undefined, product.preorder ? count : undefined)
          }
          className="
            h-[52px]
            min-w-[150px]
            items-center
            justify-center
            rounded-[14px]
            px-6
          "
          style={{
            backgroundColor: BAR_COLOR,
            opacity: canAdd ? 1 : 0.45,
          }}
        >
          <Text className="text-[17px] text-white" style={{ fontFamily: APP_FONT.semibold }}>
            {product.preorder ? translateUI("ui.6980662cc1bc6ef8", undefined, "Add pre-order") : translateUI("ui.cd77718c9af3a1ea", undefined, "Add to Cart")}
          </Text>
        </Pressable>
      ) : (
        /* QUANTITY STEPPER */
        <View
          className="
            h-[52px]
            min-w-[150px]
            flex-row
            items-center
            justify-between
            rounded-[14px]
            border
            border-gray-300
            bg-[#F3F6FF]
            px-2
          "
          style={{
            shadowColor: '#000',
            shadowOffset: {
              width: 0,
              height: 2,
            },
            shadowOpacity: 0.08,
            shadowRadius: 4,

            // Android
            elevation: 2,
          }}
        >
          {/* MINUS */}
          <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.2fc7ef3c221af709", {value1: name}, "Decrease quantity of {value1}")}
            onPress={() => decrementItem(id)}
            hitSlop={12}
            className="h-8 w-8 items-center justify-center"
          >
            <AppIcon
              icon={MinusSignIcon}
              size={17}
              color={BAR_COLOR}
            />
          </Pressable>

          {/* QUANTITY */}
          <Text
            className="
              min-w-[24px]
              text-center
              text-[14px]
              font-extrabold
            "
            style={{
              color: BAR_COLOR,
            }}
          >
            {quantity}
          </Text>

          {/* PLUS */}
          <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.d6f5c9781a8d4d07", {value1: name}, "Increase quantity of {value1}")}
            disabled={!canAdd} onPress={() => incrementItem(id)}
            hitSlop={12}
            className="h-8 w-8 items-center justify-center"
          >
            <HugeiconsIcon
              icon={PlusSignIcon}
              size={17}
              color={BAR_COLOR}
              strokeWidth={2.2}
            />
          </Pressable>
        </View>
      )}
    </View>
    </View>
  );
}
