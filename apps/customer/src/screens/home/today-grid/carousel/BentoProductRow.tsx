import { actionColors } from '../../../../theme/tokens';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { AppImage } from '../../../../components/AppImage';
import { ProductDetailSheet } from '../../../../components/ProductDetailSheet/ProductDetailSheet';
import { APP_FONT } from '../../../../theme/fonts';
import { useCartStore } from '../../../../store/useCartStore';
import { addToCart } from '../../../../store/addToCart';
import { cartLineId, requiresProductSelection } from '../../../../store/cartIdentity';
import { productAvailability } from '../../../../utils/productAvailability';
import type { Product } from '../../products/types';
import { ProductCardCartControl } from '../../products/ProductCardCartControl';

export function BentoProductRow({ product, onOverlayChange, appearance = 'dark', cartStyle }: { product: Product; onOverlayChange: (open: boolean) => void; appearance?: 'dark' | 'light' | 'list'; cartStyle?: 'app' | 'brandFilled' }) {
  const light = appearance === 'light';
  const appControl = cartStyle === 'app';
  const brandFilled = cartStyle === 'brandFilled';
  const [detail, setDetail] = useState(false);
  useEffect(() => {
    if (!detail) return;
    onOverlayChange(true);
    return () => onOverlayChange(false);
  }, [detail, onOverlayChange]);
  const available = productAvailability(product).isAvailable;
  const lineId = cartLineId(product.id, product.defaultVariantId);
  const quantity = useCartStore(state => state.items.find(item => item.id === lineId)?.quantity ?? 0);
  const discount = product.originalPrice && product.originalPrice > product.price
    ? Math.floor((1 - product.price / product.originalPrice) * 100) : 0;
  const add = () => {
    if (!available) return;
    if (requiresProductSelection(product)) { setDetail(true); return; }
    addToCart({ id: lineId, productId: product.id, variantId: product.defaultVariantId,
      name: product.name, weight: product.weight, price: product.price, originalPrice: product.originalPrice,
      storeId: product.storeId ?? '', storeName: product.storeName, imageUrl: product.imageUrl,
      category: product.categoryLabel, isAvailable: available });
  };
  // Card list row: white photo, then name, pack and price, then outline ADD.
  // The price sits under the name so the name keeps its width on narrow cards.
  if (appearance === 'list') return (
    <View style={styles.listRow} testID={`bento-product-${product.id}`}>
      <Pressable style={styles.listPhoto} onPress={() => setDetail(true)} accessibilityLabel={`View ${product.name}`} accessibilityRole="button">
        <AppImage source={{ uri: product.imageUrl }} style={styles.image} resizeMode="contain" />
      </Pressable>
      <Pressable style={styles.body} onPress={() => setDetail(true)} accessibilityRole="button" accessibilityLabel={`View ${product.name}`}>
        <Text numberOfLines={2} ellipsizeMode="tail" style={styles.listName}>{product.name}</Text>
        <Text style={styles.listWeight} numberOfLines={1}>{product.weight}</Text>
        <View style={styles.listPrices}>
          <Text style={styles.listPrice} numberOfLines={1}>₹{product.price.toLocaleString('en-IN')}</Text>
          {discount > 0 && <Text style={styles.listMrp} numberOfLines={1}>₹{product.originalPrice!.toLocaleString('en-IN')}</Text>}
        </View>
      </Pressable>
      <ProductCardCartControl name={product.name} quantity={quantity} chooseOptions={requiresProductSelection(product)} compact outlined
        addWidth={58} pillWidth={70} disabled={!available} accentColor={actionColors.fill} surfaceColor="#FFFFFF"
        onAdd={add} onIncrement={add} onDecrement={() => useCartStore.getState().decrementItem(lineId)} />
      {detail && <ProductDetailSheet product={product} visible onClose={() => setDetail(false)} />}
    </View>
  );
  return (
    <View style={[styles.row, light && styles.lightRow]} testID={`bento-product-${product.id}`}>
      <Pressable style={[styles.photo, light && styles.lightPhoto]} onPress={() => setDetail(true)} accessibilityLabel={`View ${product.name}`} accessibilityRole="button">
        <AppImage source={{ uri: product.imageUrl }} style={styles.image} resizeMode="contain" />
      </Pressable>
      <View style={styles.body}>
        <View style={styles.prices}>
          <Text style={[styles.price, light && styles.lightPrice]} numberOfLines={1}>₹{product.price.toLocaleString('en-IN')}</Text>
          {discount > 0 && <Text style={[styles.mrp, light && styles.lightMrp]} numberOfLines={1}>₹{product.originalPrice!.toLocaleString('en-IN')}</Text>}
          {discount > 0 && <Text style={[styles.offerText, light && styles.lightOffer]} numberOfLines={1}>{discount}% OFF</Text>}
        </View>
        <Pressable onPress={() => setDetail(true)} accessibilityRole="button" accessibilityLabel={`View ${product.name}`}>
          <Text numberOfLines={2} ellipsizeMode="tail" style={[styles.name, light && styles.lightName]}>{product.name}</Text>
        </Pressable>
        <Text style={[styles.weight, light && styles.lightWeight]} numberOfLines={1}>{product.weight}</Text>
      </View>
      <View style={light ? {alignSelf:'flex-end'} : undefined}><ProductCardCartControl name={product.name} quantity={quantity} chooseOptions={requiresProductSelection(product)}
        compact iconOnly iconRadius={appControl ? 12 : light ? 17 : 9} iconColor={brandFilled ? '#FFFFFF' : appControl ? undefined : light ? '#FFFFFF' : undefined} addWidth={appControl ? 30 : light ? 28 : 30} pillWidth={70} disabled={!available}
        accentColor={brandFilled || appControl ? actionColors.fill : light ? '#008A4B' : '#00A650'} surfaceColor={brandFilled ? actionColors.fill : appControl ? '#FFFFFF' : light ? '#008A4B' : '#1C1C1C'}
        onAdd={add} onIncrement={add} onDecrement={() => useCartStore.getState().decrementItem(lineId)} /></View>
      {detail && <ProductDetailSheet product={product} visible onClose={() => setDetail(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  listRow: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 8 },
  listPhoto: { width: 46, height: 52, borderRadius: 12, overflow: 'hidden', backgroundColor: '#FFFFFF', padding: 3 },
  listName: { fontFamily: APP_FONT.semibold, fontSize: 13.5, lineHeight: 17, color: '#1A1D1B' },
  listWeight: { fontFamily: APP_FONT.medium, fontSize: 12, lineHeight: 15, color: '#5E6662', marginTop: 2 },
  listPrices: { flexDirection: 'row', alignItems: 'baseline', columnGap: 4 },
  listMrp: { fontFamily: APP_FONT.medium, fontSize: 11, color: '#7E837F', textDecorationLine: 'line-through' },
  listPrice: { fontFamily: APP_FONT.bold, fontSize: 15, lineHeight: 19, color: '#1A1D1B' },
  lightRow: { minHeight: 81, borderRadius: 17, borderColor: 'transparent', backgroundColor: '#F6F6F4', padding: 7, gap: 7 },
  lightPhoto: { width: 47, height: 61, borderRadius: 12, backgroundColor: '#FFFFFF' },
  lightPrice: { color: '#181C1A' }, lightMrp: { color: '#7E837F' },
  lightOffer: { color: '#403600', backgroundColor: '#FFDD35', paddingHorizontal: 4, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },
  lightName: { color: '#2E3330' }, lightWeight: { color: '#7E837F' },
  row: { minHeight: 74, borderRadius: 14, borderWidth: 1, borderColor: '#393939', backgroundColor: '#1C1C1C', padding: 5, flexDirection: 'row', alignItems: 'center', gap: 7 },
  photo: { width: 43, height: 54, borderRadius: 11, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  image: { width: '100%', height: '100%', borderRadius: 11 },
  body: { flex: 1, minWidth: 0, gap: 3 },
  prices: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 5, rowGap: 2 },
  price: { fontFamily: APP_FONT.bold, fontSize: 13, lineHeight: 16, color: '#F5F5F5' },
  mrp: { fontFamily: APP_FONT.medium, fontSize: 10, color: '#BCBCBC', textDecorationLine: 'line-through' },
  offerText: { fontFamily: APP_FONT.semibold, fontSize: 10, color: '#00C451' },
  name: { fontFamily: APP_FONT.semibold, fontSize: 11.5, lineHeight: 14, color: '#EBEBEB' },
  weight: { fontFamily: APP_FONT.medium, fontSize: 10.5, lineHeight: 13, color: '#BDBDBD' },
});
