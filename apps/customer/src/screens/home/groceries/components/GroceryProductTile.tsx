import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { View } from 'react-native';
import { ProductCard } from '../../products/ProductCard';
import { SelfServiceProductCardView } from '../../products/ProductCardView';
import type { Product } from '../../products/types';

export function GroceryProductTile({
  product,
  previewOnly = false,
  showImage,
  imageAction = 'plus',
}: {
  product: Product;
  previewOnly?: boolean;
  showImage?: boolean;
  imageAction?: 'plus' | 'add';
}) {
  useLanguageRender();
  if (!previewOnly) return <ProductCard product={product} widthClassName="w-full" showDiscountBadge showImage={showImage} imageAction={imageAction} compact={imageAction === 'add'} />;

  // Render the existing card appearance without a detail sheet, prefetches
  // or actionable buttons. Samples cannot enter cart or wishlist.
  return (
    <View pointerEvents="none" accessible accessibilityLabel={translateUI("ui.9dad0d07fb1f42cf", {value1: product.name, value2: product.weight, value3: product.price}, "Design preview only: {value1}, {value2}, sample price {value3} rupees")}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <SelfServiceProductCardView product={product} widthClassName="w-full" showDiscountBadge showImage={showImage} imageAction={imageAction} compact={imageAction === 'add'} />
      </View>
    </View>
  );
}
