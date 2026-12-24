import { ProductTitleLayout } from '../../products/ProductTitleLayout';
import { withOnionBadgePreview } from '../../products/merchandisingBadge';
import { LocalizedText as Text } from "../../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { HORIZONTAL_PRODUCT_CARD_GAP, horizontalProductCardWidth } from '../../products/horizontalProductLayout';
import { BrowseLoadingText, BROWSE_LOADING_COPY } from '../../loading/BrowseLoadingText';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../../navigation/types';
import { mapApiProduct } from '../../../../api/products';
import { SectionTitle } from '../../components/SectionTitle';
import { useNearbyGroceryInventory } from '../useNearbyGroceryInventory';
import { selectBalancedProducts } from '../selectBalancedProducts';
import type { Product } from '../../products/types';
import type { HomeProductLayout } from '../../../../../../../packages/home-content/sectionLayout.js';
import { GroceryProductTile } from './GroceryProductTile';
import { HomeProductCollectionButton } from '../../components/HomeSectionButton';
import { SeeAllProductsButton } from './SeeAllProductsButton';

interface Props {
  title: string;
  subtitle?: string | null;
  groups: RegExp[];
  maxProducts?: number;
  previewCount?: number;
  onViewMore?: () => void;
  collectionLabel?: string;
  previewProducts?: Product[];
  // Founder's hand-picked products (admin Home Sections), shown first.
  pinnedProducts?: Product[];
  homeLayout?: HomeProductLayout;
  pinnedOnly?: boolean;
}

export function GroceryCollectionSection({ title, subtitle, groups, maxProducts = 8, previewCount, onViewMore, collectionLabel, previewProducts = [], pinnedProducts = [], homeLayout, pinnedOnly = false }: Props) {
  useLanguageRender();
  const { width: viewportWidth } = useWindowDimensions();
  const cardWidth = horizontalProductCardWidth(viewportWidth);
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { visibleProducts, hasLocation, isLoading, isError, retry } = useNearbyGroceryInventory();
  const limit = previewCount ?? maxProducts;
  const availablePicks = pinnedProducts.filter((p) => p.isAvailable !== false);
  const pinnedIds = new Set(availablePicks.map((p) => p.id));
  const matched = pinnedOnly ? [] : selectBalancedProducts(visibleProducts, groups, visibleProducts.length)
    .filter((product) => !pinnedIds.has(product.id));
  const allProducts = [...availablePicks, ...matched.map(mapApiProduct)];
  const realProducts = [...availablePicks, ...matched.slice(0, limit).map(mapApiProduct)].slice(0, limit);
  const grid = homeLayout === 'grid' || (!homeLayout && !!previewCount);
  const previewOnly = __DEV__ && process.env.EXPO_PUBLIC_ENABLE_DESIGN_PREVIEWS === 'true' && realProducts.length === 0 && previewProducts.length > 0;
  const products = withOnionBadgePreview(previewOnly ? previewProducts.slice(0, previewCount ?? maxProducts) : realProducts, title);

  return (
    <ProductTitleLayout products={products}><View className="mb-10 pt-10">
      <SectionTitle subtitle={subtitle}>{title}</SectionTitle>

      {products.length > 0 ? (
        <>
          {grid ? (
            <View className="px-2">
              {previewOnly && <Text className="mb-3 text-[11px] text-ink/50">{translateUI("ui.f903e38914153ce1", undefined, "Design preview · Sample products and prices")}</Text>}
              <View className="-mx-1 flex-row flex-wrap items-start gap-y-5">
                {products.map((product) => (
                  <View key={product.id} className="px-1" style={{ width: '33.333333%' }}>
                    <GroceryProductTile product={product} previewOnly={previewOnly} />
                  </View>
                ))}
              </View>
              {onViewMore && allProducts.length > products.length && !previewOnly && (
                <SeeAllProductsButton products={products} sectionTitle={title} onPress={onViewMore} />
              )}
            </View>
          ) : (
            <View>
              {previewOnly && <Text className="mb-3 px-4 text-[11px] text-ink/50">{translateUI("ui.f903e38914153ce1", undefined, "Design preview · Sample products and prices")}</Text>}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="items-start px-4" contentContainerStyle={{ gap: HORIZONTAL_PRODUCT_CARD_GAP }} snapToInterval={cardWidth + HORIZONTAL_PRODUCT_CARD_GAP} snapToAlignment="start" decelerationRate="fast">
                {products.map((product) => (
                  <View key={product.id} style={{ width: cardWidth }}>
                    <GroceryProductTile product={product} previewOnly={previewOnly} />
                  </View>
                ))}
              </ScrollView>
            </View>
          )}
          {!onViewMore && !previewOnly && (
            <HomeProductCollectionButton
              label={collectionLabel || 'See all'}
              title={title}
              preview={products}
              products={allProducts}
            />
          )}
        </>
      ) : (
        <View className="mx-4 items-center gap-3 rounded-2xl bg-mist/50 px-4 py-6">
          {!hasLocation ? (
            <>
              <Text className="text-center text-sm text-ink/60">{translateUI("ui.c3ac65a854c489a6", undefined, "Choose your delivery address to see available products.")}</Text>
              <Pressable accessibilityRole="button" onPress={() => navigation.navigate('SelectLocation')} className="min-h-11 justify-center rounded-full bg-primary px-4">
                <Text className="text-sm font-semibold text-white">{translateUI("ui.83bbbb83cfbe9867", undefined, "Choose location")}</Text>
              </Pressable>
            </>
          ) : isLoading ? (
            <>
              <BrowseLoadingText message={BROWSE_LOADING_COPY.grocery} />
            </>
          ) : isError ? (
            <>
              <Text className="text-center text-sm text-ink/60">{translateUI("ui.77683c2a550096d0", undefined, "We couldn’t load these products. Please try again.")}</Text>
              <Pressable accessibilityRole="button" onPress={retry} className="min-h-11 justify-center rounded-full bg-primary px-4">
                <Text className="text-sm font-semibold text-white">{translateUI("ui.d8b8392e2c542950", undefined, "Try again")}</Text>
              </Pressable>
            </>
          ) : (
            <Text className="text-center text-sm text-ink/60">{translateUI("ui.05f8bb36f8813cd8", undefined, "No ")}{title.toLowerCase()} {translateUI("ui.383d9f91e653e27b", undefined, " available from nearby shops right now.")}</Text>
          )}
        </View>
      )}
    </View></ProductTitleLayout>
  );
}
