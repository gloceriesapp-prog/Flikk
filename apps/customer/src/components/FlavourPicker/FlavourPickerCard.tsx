import { ContentText } from "../../features/language/content/ContentText";
import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
import { Pressable, View } from 'react-native';
import { Add01Icon, MinusSignIcon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../AppIcon';
import { AppImage } from '../AppImage';
import { RupeePrice } from '../RupeePrice';
import { MAIN_PRODUCT_CHOICE } from '../ProductDetailSheet/flavourSelection';
import { flavourPacks, flavourPrice } from './flavourPricing';
import { flavourAvailableQuantity, canAddFlavourPack } from './flavourStock';
import { stockLabel } from '../stockLabel';
import { styles } from './FlavourPicker.styles';
import type { Product, ProductOption } from '../../screens/home/products/types';
import { cartLineId, type CutSize, type Serving } from '../../store/cartIdentity';
import { useCartStore } from '../../store/useCartStore';
import { addToCart } from '../../store/addToCart';
import type { CartPreorder } from '../../store/preorder';
import { requiresChickenCut } from '../../store/cartIdentity';
import { ProductCutOptions } from '../ProductDetailSheet/ProductCutOptions';
type Pack = ReturnType<typeof flavourPacks>[number];

// Chicken packs use full-width landscape rows with their required cuts below.
// Other packs keep the photo-overlay control and portrait rail layout.
export function FlavourPickerCard({ product, option, pack, isAvailable, availabilityLabel, cut, onSelectCut, serving, preorder, showFlavour }: {
  product: Product; option: ProductOption; pack: Pack; isAvailable: boolean; availabilityLabel?: string;
  cut?: CutSize; serving?: Serving; preorder?: CartPreorder; showFlavour?: boolean;
  onSelectCut?: (cut: CutSize) => void;
}) {
  useLanguageRender();
  const chosen = option.id === MAIN_PRODUCT_CHOICE ? undefined : option;
  const id = cartLineId(product.id, pack.id, cut, chosen?.id, serving);
  const quantity = useCartStore(state => state.items.find(item => item.id === id)?.quantity ?? 0);
  const decrement = useCartStore(state => state.decrementItem);
  const { price, originalPrice } = flavourPrice(product, chosen, pack.id ? { ...pack, id: pack.id } : undefined);
  const unavailable = !isAvailable || !option.isAvailable || pack.isAvailable === false;
  const availableCount = flavourAvailableQuantity(product, chosen, pack);
  const lowStock = stockLabel(availableCount, !unavailable);
  const atStockLimit = useCartStore(state => !canAddFlavourPack(product, chosen, pack, state.items, quantity === 0 ? product.preorder?.minQty ?? 1 : 1));
  const needsSlot = !!product.preorder && !preorder;
  const landscape = requiresChickenCut(product);
  const needsCut = landscape && !cut;
  // Screen-reader name: product or flavour, then the pack.
  const label = `${option.name}, ${pack.label}`;
  function add() {
    if (blocked) return;
    addToCart({ id, productId: product.id, category: product.categoryLabel, variantId: pack.id, optionId: chosen?.id, optionName: chosen?.name,
      cutSize: cut, serving, name: product.name, weight: pack.label, price, originalPrice,
      imageUrl: option.imageUrl ?? product.imageUrl, storeId: product.storeId ?? '', storeName: product.storeName,
      isAvailable: !unavailable, preorderMinQty: product.preorder?.minQty }, product.preorder ? preorder : undefined);
  }
  const blocked = unavailable || needsSlot || needsCut || atStockLimit;
  const quantityControl = quantity > 0 ? <View style={[styles.stepper, landscape && styles.landscapeStepper]}>
        <Pressable onPress={() => decrement(id)} accessibilityRole="button" accessibilityLabel={translateUI("ui.0ab4d0cee3a18a6e", {value1: label}, "Remove {value1}")} style={styles.step} hitSlop={6}>
          <AppIcon icon={MinusSignIcon} size={17} color="#FFFFFF" strokeWidth={2.2} />
        </Pressable>
        <Text style={styles.quantity} accessibilityLiveRegion="polite">{quantity}</Text>
        <Pressable onPress={add} disabled={blocked} accessibilityRole="button" accessibilityLabel={translateUI("ui.2f36bbee1a6ffbec", {value1: label}, "Add another {value1}")} style={[styles.step, blocked && { opacity: 0.4 }]} hitSlop={6}>
          <AppIcon icon={Add01Icon} size={17} color="#FFFFFF" strokeWidth={2.2} />
        </Pressable>
      </View> : <Pressable onPress={add} disabled={blocked} accessibilityRole="button"
        accessibilityLabel={translateUI("ui.909a6fd7305d3d1f", {value1: label}, "Add {value1} to cart")} style={[styles.plus, landscape && styles.landscapePlus, blocked && { opacity: 0.4 }]} hitSlop={6}>
        <AppIcon icon={Add01Icon} size={19} color="#FFFFFF" strokeWidth={2.2} />
      </Pressable>;
  return <View style={[styles.card, landscape && styles.landscapeCard, unavailable && styles.cardOff]}>
    <View style={[styles.cardBody, landscape && styles.landscapeBody]}>
    <View style={landscape ? styles.landscapeMain : undefined}>
    <View style={[styles.imageBox, landscape && styles.landscapeImage]}>
      <AppImage source={{ uri: option.imageUrl ?? product.imageUrl }} style={styles.image} resizeMode="contain" />
      {typeof product.isVeg === 'boolean' && <View pointerEvents="none" style={[styles.veg, { borderColor: product.isVeg ? '#00A650' : '#E23744' }]}>
        <View style={[styles.vegDot, { backgroundColor: product.isVeg ? '#00A650' : '#E23744' }]} />
      </View>}
      {!landscape ? quantityControl : null}
    </View>
    <View style={[styles.details, landscape && styles.landscapeDetails]}>
      <Text style={styles.pack} numberOfLines={1}>{pack.label}</Text>
      {showFlavour && chosen ? <Text style={styles.flavour} numberOfLines={1}><ContentText entity={option.id === "main-product" ? "product" : "product_option"} entityId={option.id === "main-product" ? product.id : option.id} field="name" source={option.name} /></Text> : null}
      {unavailable ? <Text style={styles.offLabel}>{!isAvailable ? availabilityLabel ?? 'Unavailable' : translateUI("ui.b804f4350903a467", undefined, "Out of stock")}</Text>
        : needsCut ? <Text style={styles.offLabel}>Choose cut size</Text>
        : needsSlot ? <Text style={styles.offLabel}>{translateUI("ui.90f70b1c98818cbc", undefined, "Pick a slot above")}</Text> : null}
      <View style={landscape ? styles.landscapePurchase : undefined}>
      <View style={[styles.priceRow, landscape && styles.landscapePrice]}>
        <RupeePrice amount={price} size={16} />
        {originalPrice != null && originalPrice > price ? <RupeePrice amount={originalPrice} size={13} strike color="#9AA0A8" /> : null}
      </View>
      {landscape ? quantityControl : null}
      </View>
    </View>
    </View>
    {landscape && onSelectCut ? <View style={styles.landscapeCuts}><ProductCutOptions compact horizontal selected={cut} onSelect={onSelectCut} /></View> : null}
    </View>
    {!unavailable && lowStock ? <View style={styles.stockStrip}><Text style={styles.stock}>{translateUI("ui.c42d075a71e6222c", undefined, "Only ")}{lowStock}</Text></View> : null}
  </View>;
}
