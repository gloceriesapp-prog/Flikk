import { ContentText } from "../../../features/language/content/ContentText";
import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import {
  Add01Icon,
  Bookmark02Icon,
  MinusSignIcon,
} from '@hugeicons/core-free-icons';
import { Pressable, View } from 'react-native';
import { RupeePrice } from '../../../components/RupeePrice';

import { AppImage as Image } from '../../../components/AppImage';
import { AppIcon } from '../../../components/AppIcon';
import { PLACEHOLDER_IMAGE_URI } from '../../../theme/placeholderImage';
import {
  useCartStore,
  type CartItem,
} from '../../../store/useCartStore';
import { useWishlistStore } from '../../../store/useWishlistStore';
import type { CartAvailability } from '../../../api/checkout';
import { CUT_SIZE_LABEL, cartIdentity, SERVING_LABEL } from '../../../store/cartIdentity';
import type { Product } from '../../home/products/types';
import { actionColors } from '../../../theme/tokens';

const STEPPER_TINT = '#155DFC';

function cartItemToProduct(item: CartItem): Product {
  return {
    id: cartIdentity(item).productId,
    name: item.name,
    categoryLabel: item.category,
    localName: '',
    weight: item.weight,
    price: item.price,
    originalPrice: item.originalPrice,
    rating: 0,
    ratingCount: '',
    imageSeed: item.id,
    imageUrl: item.imageUrl,
    storeId: item.storeId,
    storeName: item.storeName,
  };
}

interface Props {
  item: CartItem;
  availability?: CartAvailability['lines'][number];
}

export function CartItemRow({ item, availability }: Props) {
  useLanguageRender();
  const removeItem = useCartStore((state) => state.removeItem);
  const unavailable = availability != null && !availability.eligible;
  const productId = cartIdentity(item).productId;
  const requestedQuantity = useCartStore((state) => state.items.reduce((sum, line) =>
    cartIdentity(line).productId === productId ? sum + line.quantity : sum, 0));
  const shopClosed = availability?.status === 'STORE_CLOSED';
  const cannotIncrease = (unavailable && !shopClosed) || (availability?.availableQuantity != null && requestedQuantity >= availability.availableQuantity);
  const incrementItem = useCartStore(
    (state) => state.incrementItem,
  );

  const decrementItem = useCartStore(
    (state) => state.decrementItem,
  );

  const isSaved = useWishlistStore(
    (state) => state.isWishlisted(cartIdentity(item).productId),
  );

  const toggleWishlist = useWishlistStore(
    (state) => state.toggle,
  );

  const lineTotal =
    item.price * item.quantity;

  const hasDiscount =
    item.originalPrice != null &&
    item.originalPrice > item.price;

  const originalLineTotal = hasDiscount
    ? item.originalPrice! * item.quantity
    : null;

  return (
    <View className="flex-row items-start gap-3 py-3.5">

      {/* IMAGE */}
      <View
        className={`
    relative
    h-[68px]
    w-[68px]
    overflow-hidden
    rounded-2xl
    border
    border-gray-100
    ${item.imageUrl
            ? 'bg-[#F3F4F6]'
            : 'bg-white'
          }
  `}
      >
        <Image
          source={{
            uri: item.imageUrl || PLACEHOLDER_IMAGE_URI,
          }}
          className={
            item.imageUrl
              ? 'h-full w-full p-2'
              : 'h-full w-full'
          }
          resizeMode={
            item.imageUrl ? 'contain' : 'cover'
          }
        />
      </View>


      {/* PRODUCT INFO */}
      <View className="min-w-0 flex-1 gap-1 pr-1">

        {!unavailable && availability?.availableQuantity != null && availability.availableQuantity <= 10 && (
          <Text className="mb-1 self-start rounded-md bg-[#FFF7E6] px-2 py-1 text-[11px] font-semibold text-[#946B14]">{translateUI("ui.c42d075a71e6222c", undefined, "Only ")}{availability.availableQuantity} {translateUI("ui.bce319cfa7b7782f", undefined, " left")}</Text>
        )}
        {unavailable && !shopClosed && (
          <View className="mb-1 gap-1.5">
            <Text className="self-start rounded-md bg-[#FFF0EE] px-2 py-1 text-[11px] font-bold text-[#B42318]">{availability.message ?? 'Unavailable'}</Text>
            <Pressable onPress={() => removeItem(item.id)} accessibilityRole="button"><Text className="text-[12px] font-semibold text-[#155DFC]">{translateUI("ui.5a89edf2867d98dd", undefined, "Remove item")}</Text></Pressable>
          </View>
        )}
        <Text
          numberOfLines={2}
          className="
            text-[14.5px]
            font-semibold
            leading-[19px]
            text-ink
          "
        >
          <ContentText entity="product" entityId={productId} field="name" source={item.name} />
        </Text>

        <Text
          className="
            text-[14px]
            font-semibold
            text-ink/50
          "
        >
          {[item.weight, item.cutSize ? CUT_SIZE_LABEL[item.cutSize] : null, item.optionName, item.serving ? SERVING_LABEL[item.serving] : null].filter(Boolean).join(' · ')}
        </Text>

        {/* SAVE FOR LATER */}
        <Pressable
          onPress={() =>
            toggleWishlist(
              cartItemToProduct(item),
            )
          }
          hitSlop={8}
          className="
            mt-0.5
            flex-row
            items-center
            gap-1
            self-start
            active:opacity-60
          "
        >
          <AppIcon
            icon={Bookmark02Icon}
            size={13}
            color={
              isSaved
                ? STEPPER_TINT
                : '#155DFC99'
            }
            fill={
              isSaved
                ? STEPPER_TINT
                : 'transparent'
            }
          />

          <Text className="text-[12px] font-semibold text-[#155DFC]">
            {isSaved
              ? translateUI("ui.b8e147563157a987", undefined, "Saved for later")
              : translateUI("ui.ce3cf1fbf050b524", undefined, "Save for later")}
          </Text>
        </Pressable>
      </View>


      {/* RIGHT SIDE */}
      <View className="items-end gap-2">

        {/* QUANTITY STEPPER */}
        <View style={{ width: 80, height: 32, borderRadius: 10, backgroundColor: actionColors.deep, paddingRight: 2, paddingBottom: 2 }}>
          <View className="flex-1 flex-row items-center overflow-hidden"
            style={{ borderRadius: 9, borderWidth: 1.5, borderColor: actionColors.fill, backgroundColor: actionColors.soft }}>
            <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.2fc7ef3c221af709", {value1: item.name}, "Decrease quantity of {value1}")}
              onPress={() => decrementItem(item.id)} hitSlop={{ top: 8, bottom: 8 }}
              className="h-full flex-1 items-center justify-center active:bg-[#D9E6FF]">
              <AppIcon icon={MinusSignIcon} size={15} color={actionColors.fill} />
            </Pressable>
            <Text className="min-w-[22px] text-center text-[12px] font-semibold text-[#155DFC]">
              {item.quantity}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.d6f5c9781a8d4d07", {value1: item.name}, "Increase quantity of {value1}")}
              disabled={cannotIncrease} accessibilityState={{ disabled: cannotIncrease }}
              onPress={() => incrementItem(item.id)} hitSlop={{ top: 8, bottom: 8 }}
              className="h-full flex-1 items-center justify-center active:bg-[#D9E6FF]"
              style={{ opacity: cannotIncrease ? 0.35 : 1 }}>
              <AppIcon icon={Add01Icon} size={16} color={actionColors.fill} />
            </Pressable>
          </View>
        </View>


        {/* PRICE */}
        <View className="items-end">

          {/* CURRENT PRICE */}
          <RupeePrice amount={lineTotal} size={17} />

          {/* MRP */}
          {originalLineTotal != null && (
            <View className="mt-0.5 flex-row items-center gap-1">
              <Text className="text-[11px] font-semibold text-ink/40">
                {translateUI("ui.442f17856787a27b", undefined, "MRP")}</Text>

              <RupeePrice amount={originalLineTotal} size={12} strike color="#101C1066" />
            </View>
          )}
        </View>

      </View>
    </View>
  );
}
