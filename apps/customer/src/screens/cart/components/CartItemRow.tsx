import { ContentText } from "../../../features/language/content/ContentText";
import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateCopy, translateUI, useLanguageRender } from "../../../features/language/translate";
import { Add01Icon, MinusSignIcon } from '@hugeicons/core-free-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { RupeePrice } from '../../../components/RupeePrice';
import { PriceText } from '../../../components/PriceText';
import { AppImage as Image } from '../../../components/AppImage';
import { AppIcon } from '../../../components/AppIcon';
import { PLACEHOLDER_IMAGE_URI } from '../../../theme/placeholderImage';
import { useCartStore, type CartItem } from '../../../store/useCartStore';
import { useWishlistStore } from '../../../store/useWishlistStore';
import type { CartAvailability } from '../../../api/checkout';
import { CUT_SIZE_LABEL, cartIdentity, SERVING_LABEL } from '../../../store/cartIdentity';
import type { Product } from '../../home/products/types';
import { actionColors } from '../../../theme/tokens';
import { APP_FONT } from '../../../theme/fonts';
import { rowStockMessage } from '../quote/outOfStock';

export function cartItemToProduct(item: CartItem): Product {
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

// Photo, name, pack size and a save-for-later link on the left; an outlined
// stepper with the line total under it on the right. Out-of-stock lines never
// reach here (the cart removes them, quote/outOfStock.ts); other problems
// show one message without stock counts.
export function CartItemRow({ item, availability }: Props) {
  useLanguageRender();
  const removeItem = useCartStore((state) => state.removeItem);
  const incrementItem = useCartStore((state) => state.incrementItem);
  const decrementItem = useCartStore((state) => state.decrementItem);
  const productId = cartIdentity(item).productId;
  const requestedQuantity = useCartStore((state) => state.items.reduce((sum, line) =>
    cartIdentity(line).productId === productId ? sum + line.quantity : sum, 0));
  const isSaved = useWishlistStore((state) => state.isWishlisted(productId));
  const toggleWishlist = useWishlistStore((state) => state.toggle);

  const message = rowStockMessage(availability);
  const shopClosed = availability?.status === 'STORE_CLOSED';
  const cannotIncrease = (availability != null && !availability.eligible && !shopClosed)
    || (availability?.availableQuantity != null && requestedQuantity >= availability.availableQuantity);
  const details = [item.weight, item.cutSize ? CUT_SIZE_LABEL[item.cutSize] : null, item.optionName,
    item.serving ? SERVING_LABEL[item.serving] : null].filter(Boolean).join(' · ');
  const mrp = item.originalPrice;
  const showMrp = typeof mrp === 'number' && Number.isFinite(mrp) && mrp > item.price;

  return (
    <View style={styles.row}>
      <View style={styles.photo}>
        <Image source={{ uri: item.imageUrl || PLACEHOLDER_IMAGE_URI }}
          style={item.imageUrl ? styles.photoImage : StyleSheet.absoluteFill}
          resizeMode={item.imageUrl ? 'contain' : 'cover'} accessible={false} />
      </View>

      <View style={styles.info}>
        <Text numberOfLines={2} style={styles.name}>
          <ContentText entity="product" entityId={productId} field="name" source={item.name} />
        </Text>
        {details ? <Text numberOfLines={1} style={styles.details}>{details}</Text> : null}
        {message ? <View style={styles.issue}>
          <Text style={styles.issueText}>{translateCopy(message)}</Text>
          {availability?.status !== 'INSUFFICIENT_STOCK' && <Pressable onPress={() => removeItem(item.id)} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.removeText}>{translateUI('ui.5a89edf2867d98dd', undefined, 'Remove item')}</Text>
          </Pressable>}
        </View> : null}
        <Pressable onPress={() => toggleWishlist(cartItemToProduct(item))} hitSlop={8} accessibilityRole="button"
          accessibilityState={{ selected: isSaved }} style={styles.favourite} className="active:opacity-60">
          <Text style={styles.favouriteText}>
            {isSaved ? translateUI('ui.b8e147563157a987', undefined, 'Saved for later') : translateUI('ui.ce3cf1fbf050b524', undefined, 'Save for later')}
          </Text>
        </Pressable>
      </View>

      <View style={styles.controls}>
        <View style={styles.stepper}>
          <Pressable accessibilityRole="button"
            accessibilityLabel={translateUI('ui.2fc7ef3c221af709', { value1: item.name }, 'Decrease quantity of {value1}')}
            onPress={() => decrementItem(item.id)} hitSlop={{ top: 6, bottom: 6 }}
            style={styles.quantityAction} className="active:opacity-60">
            <AppIcon icon={MinusSignIcon} size={16} color={actionColors.fill} />
          </Pressable>
          <Text style={styles.quantity}>{item.quantity}</Text>
          <Pressable accessibilityRole="button"
            accessibilityLabel={translateUI('ui.d6f5c9781a8d4d07', { value1: item.name }, 'Increase quantity of {value1}')}
            disabled={cannotIncrease} accessibilityState={{ disabled: cannotIncrease }}
            onPress={() => incrementItem(item.id)} hitSlop={{ top: 6, bottom: 6 }}
            style={[styles.quantityAction, cannotIncrease && styles.disabled]} className="active:opacity-60">
            <AppIcon icon={Add01Icon} size={16} color={actionColors.fill} />
          </Pressable>
        </View>
        <View style={styles.prices}>
          {showMrp && <PriceText
            accessibilityLabel={translateUI('cart.item.originalPrice', { value1: Math.round(mrp * item.quantity * 100) / 100 }, 'MRP ₹{value1}')}
            style={styles.mrp}>{Math.round(mrp * item.quantity * 100) / 100}</PriceText>}
          <RupeePrice amount={Math.round(item.price * item.quantity * 100) / 100} size={15} color="#242936" style={{ fontFamily: APP_FONT.bold }} />
        </View>
      </View>
    </View>
  );
}

const GREY = '#8A8F96';
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 14 },
  photo: { width: 56, height: 72, borderRadius: 8, borderWidth: 1, borderColor: '#F0F0F1', backgroundColor: '#F8F8F9', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  photoImage: { width: 50, height: 66 },
  info: { flex: 1, minWidth: 0, gap: 3 },
  name: { fontFamily: APP_FONT.semibold, fontSize: 15, lineHeight: 19, letterSpacing: -0.15, color: '#101010' },
  details: { fontFamily: APP_FONT.regular, fontSize: 13.5, lineHeight: 18, color: GREY },
  issue: { marginTop: 2, gap: 4, alignItems: 'flex-start' },
  issueText: { fontFamily: APP_FONT.semibold, fontSize: 12, lineHeight: 16, color: '#B42318' },
  removeText: { fontFamily: APP_FONT.semibold, fontSize: 12, lineHeight: 16, color: actionColors.fill },
  favourite: { alignSelf: 'flex-start', marginTop: 4 },
  favouriteText: { fontFamily: APP_FONT.medium, fontSize: 13.5, lineHeight: 18, color: GREY,
    textDecorationLine: 'underline', textDecorationStyle: 'dashed', textDecorationColor: GREY },
  controls: { alignItems: 'flex-end', gap: 8, paddingTop: 7 },
  prices: { maxWidth: 130, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', columnGap: 2, rowGap: 2 },
  mrp: { fontFamily: APP_FONT.regular, fontSize: 13, lineHeight: 18, color: GREY, textDecorationLine: 'line-through' },
  stepper: {
    width: 88, height: 34, flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: actionColors.fill, borderRadius: 10, backgroundColor: '#FFFFFF',
  },
  quantityAction: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center' },
  quantity: { minWidth: 22, fontFamily: APP_FONT.semibold, fontSize: 15, lineHeight: 20, textAlign: 'center', color: actionColors.fill },
  disabled: { opacity: 0.35 },
});
