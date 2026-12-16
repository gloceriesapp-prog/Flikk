import { actionColors } from '../../../../theme/tokens';
import { selectSweetsShelf, type SweetsShelf } from './shelves';
import { createContext, useContext } from 'react';
import { AppImage as Image } from '../../../../components/AppImage';
import { Pressable, type PressableProps } from 'react-native';
import type { Product } from '../../products/types';
import { addToCart } from '../../../../store/addToCart';
import { cartLineId } from '../../../../store/cartIdentity';

// One already-cached inventory result for every shelf. Never use design samples
// as a fallback: a missing collection is empty, not a fabricated product/price.
export const SweetsCatalogueContext = createContext<readonly Product[]>([]);
export function useSweetsShelf<T extends {id: string; name: string; price: number}>(shelf: SweetsShelf, templates: readonly T[], limit = 24): T[] {
 const products = useContext(SweetsCatalogueContext);
 return selectSweetsShelf(products, shelf, limit).map((p, i) => ({
  ...templates[i % templates.length], id: p.id, name: p.name, price: p.price,
  weight: p.weight, bestseller: p.freshnessTag?.toLowerCase() === 'best seller',
 } as T));
}
export function CatalogueSweetImage({id}: {id: string}) {
 const product = useContext(SweetsCatalogueContext).find(p => p.id === id);
 return product?.imageUrl ? <Image source={{uri:product.imageUrl}} contentFit="cover" cachePolicy="memory-disk" style={{width:'100%',height:'100%',borderRadius:12}} accessibilityLabel={product.name} /> : null;
}
export function useSweetPurchase(id: string) {
 const product = useContext(SweetsCatalogueContext).find(p => p.id === id);
 const available = !!product && product.isAvailable === true;
 return { available, add: () => {
  if (!product || !available || !product.storeId || !product.defaultVariantId) return;
  addToCart({id:cartLineId(product.id,product.defaultVariantId),productId:product.id,
   variantId:product.defaultVariantId,category:product.categoryLabel,name:product.name,
   weight:product.weight,price:product.price,originalPrice:product.originalPrice,
   storeId:product.storeId,storeName:product.storeName,imageUrl:product.imageUrl,isAvailable:available});
 }};
}

export function CatalogueSweetButton({productId,children,style,...props}: PressableProps & {productId: string}) {
 const purchase = useSweetPurchase(productId);
 return <Pressable {...props} style={state => [typeof style === 'function' ? style(state) : style, { backgroundColor: actionColors.fill, borderColor: actionColors.fill }, !purchase.available && { opacity: 0.45 }]} disabled={!purchase.available} accessibilityState={{ disabled: !purchase.available }} onPress={purchase.add} accessibilityLabel={purchase.available ? 'Add to cart' : 'Currently unavailable'}>{children}</Pressable>;
}
