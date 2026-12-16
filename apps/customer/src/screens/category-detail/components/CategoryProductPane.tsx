import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { ScreenSkeleton } from '../../../components/loading/ScreenSkeleton';
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { useProductListLoading } from '../../../components/media/useProductListLoading';
import { ImageRequestPriorityBoundary } from '../../../components/media/ImageRequestPriority';
import type { Product } from '../../home/products/types';
import { GroceryProductTile } from '../../home/groceries/components/GroceryProductTile';
import { CategoryFilterBar } from '../filters/CategoryFilterBar';
import { CategoryFilterSheet } from '../filters/CategoryFilterSheet';
import { activeFilterCount, DEFAULT_FILTERS, getTypeOptions, type FilterPanel, type ProductFilters } from '../filters/productFilters';

interface Props {
  products: Product[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  previewOnly: boolean;
  filters: ProductFilters;
  onFiltersChange: (filters: ProductFilters) => void;
  showFilters?: boolean;
  columns?: number;
  bottomPadding?: number;
  serverTypes?: string[];
  serverBrands?: string[];
  onLoadMore?: () => void;
  loadingMore?: boolean;
  loadMoreError?: boolean;
  onRetryMore?: () => void;
}

export function CategoryProductPane({
  products, isLoading, isError, onRetry, previewOnly, filters, onFiltersChange,
  serverTypes, serverBrands, onLoadMore, loadingMore, loadMoreError, onRetryMore, showFilters = true, columns = 2, bottomPadding = 64,
}: Props) {
  useLanguageRender();
  const [panel, setPanel] = useState<FilterPanel | null>(null);
  const list = useRef<FlashListRef<Product>>(null);
  const types = useMemo(() => serverTypes ? serverTypes.map(label => ({ id: label.toLowerCase(), label })) : getTypeOptions(products), [products, serverTypes]);
  const brands = useMemo(() => (serverBrands ?? []).map(name => ({ id: name, name, productIds: [] })), [serverBrands]);
  const filteredProducts = products;
  const loading = useProductListLoading(filteredProducts, columns, onLoadMore);
  const changeFilters = (next: ProductFilters) => {
    onFiltersChange(next);
    list.current?.scrollToOffset({ offset: 0, animated: false });
  };

  return (
    // Constrain the filter ScrollView to the product column on every width.
    <View className="flex-1 overflow-hidden bg-white" style={{ minWidth: 0 }}>
      {showFilters && <CategoryFilterBar filters={filters} onOpen={setPanel} />}
      {isError && products.length > 0 && <Pressable accessibilityRole="button" onPress={onRetry} className="px-3 py-2"><Text className="text-[12px] text-[#F81947]">{translateUI("ui.744e2f62383afce0", undefined, "Couldn’t refresh products. Tap to retry.")}</Text></Pressable>}
      <View className="flex-1">
        <FlashList
          ref={list}
          testID="category-product-grid"
          data={filteredProducts}
          numColumns={columns}
          onViewableItemsChanged={loading.onViewableItemsChanged}
          viewabilityConfig={loading.viewabilityConfig}
          onEndReached={onLoadMore}
          onEndReachedThreshold={0.4}
          ListFooterComponent={loadingMore ? <ActivityIndicator className="py-4" color="#F81947" /> : loadMoreError && onRetryMore ? <Pressable accessibilityRole="button" accessibilityLabel="Retry loading more products" onPress={onRetryMore} className="min-h-11 items-center justify-center px-3 py-3"><Text className="text-[13px] font-semibold text-[#F81947]">{translateUI('category.retryMore', undefined, 'Retry loading more')}</Text></Pressable> : null}
          keyExtractor={(product) => product.id}
          contentContainerStyle={{ paddingTop: 4, paddingLeft: 6, paddingRight: 6, paddingBottom: bottomPadding }}
          showsVerticalScrollIndicator={false}
          refreshing={previewOnly ? undefined : isLoading}
          onRefresh={previewOnly ? undefined : onRetry}
          ListEmptyComponent={
            <View className="items-center gap-3 px-4 py-12">
              {isLoading ? <ScreenSkeleton columns={columns === 3 ? 3 : 2} label={translateUI("ui.830bd5128d9e8e94", undefined, "Loading products")} /> : <>
                <Text className="text-center text-[14px] leading-5 text-ink/60">{isError ? translateUI("ui.8891653768b417e1", undefined, "We couldn’t load these products.") : products.length > 0 ? translateUI("ui.f748b87b618f1d19", undefined, "No products match your filters.") : translateUI("ui.1ea4f2b60ff4eb77", undefined, "No products available in this category yet.")}</Text>
                {isError ? <Pressable accessibilityRole="button" onPress={onRetry} className="min-h-11 justify-center rounded-xl bg-[#F81947] px-4"><Text className="font-semibold text-white">{translateUI("ui.d8b8392e2c542950", undefined, "Try again")}</Text></Pressable> : activeFilterCount(filters) > 0 && <Pressable accessibilityRole="button" onPress={() => changeFilters({ ...DEFAULT_FILTERS })} className="min-h-11 justify-center px-4"><Text className="font-semibold text-[#F81947]">{translateUI("ui.7179ea0035fca783", undefined, "Clear filters")}</Text></Pressable>}
              </>}
            </View>
          }
          renderItem={({ item, index }) => (
            <View style={{ flex: 1, paddingHorizontal: 6, paddingBottom: 26 }}>
              <ImageRequestPriorityBoundary priority={loading.visibleIndices.has(index) ? 'high' : 'low'}>
              <GroceryProductTile product={item} previewOnly={previewOnly} imageAction="add" />
              </ImageRequestPriorityBoundary>
            </View>
          )}
        />
      </View>
      {showFilters && <CategoryFilterSheet panel={panel} filters={filters} types={types} brands={brands} onChange={changeFilters} onClose={() => setPanel(null)} />}
    </View>
  );
}
