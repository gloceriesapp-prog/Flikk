import { translateUI , useLanguageRender} from "../../features/language/translate";
import { useMemo, useState } from 'react';
import { ScreenStatusBar as StatusBar } from '../../components/ScreenStatusBar';
import { View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCollectionBottomPadding } from '../../navigation/home/useCollectionBottomPadding';
import { CategoryDetailHeader } from './components/CategoryDetailHeader';
import { SubCategorySidebar } from './components/SubCategorySidebar';
import { CategoryProductPane } from './components/CategoryProductPane';
import { DEFAULT_FILTERS, type ProductFilters } from './filters/productFilters';
import { isRealCategoryId } from './filters/productFilters';
import { useCategoryProducts, useRealSubCategories, useSubCategoryProducts } from './useRealCategoryDetail';
import type { DetailSubCategory } from './types';
import type { AppStackParamList } from '../../navigation/types';

const ALL_TAB: DetailSubCategory = { id: 'all', get label() { return translateUI("ui.a52ace420f2175d0", undefined, "All"); } };
type Props = NativeStackScreenProps<AppStackParamList, 'CategoryDetail'>;

export function CategoryDetailScreen({ navigation, route }: Props) {
  useLanguageRender();
  const productBottomPadding = useCollectionBottomPadding(64);
  return (
    <CategoryDetailContent
      key={`${route.params.categoryId}:${route.params.subcategoryId ?? 'all'}`}
      categoryId={route.params.categoryId}
      label={route.params.label}
      initialSubcategoryId={route.params.subcategoryId}
      productBottomPadding={productBottomPadding}
      onBack={() => navigation.goBack()}
      onSearch={() => navigation.navigate('Search')}
    />
  );
}

interface ContentProps {
  initialSubcategoryId?: string;
  showFilters?: boolean;
  productColumns?: number;
  productBottomPadding?: number;
  categoryId: string;
  label: string;
  onBack: () => void;
  onSearch: () => void;
}

export function CategoryDetailContent({
  categoryId, label, initialSubcategoryId, onBack, onSearch, showFilters = true, productColumns, productBottomPadding,
}: ContentProps) {
  useLanguageRender();
  const [selectedSubId, setSelectedSubId] = useState(initialSubcategoryId ?? 'all');
  const isReal = isRealCategoryId(categoryId);
  const [filters, setFilters] = useState<ProductFilters>({ ...DEFAULT_FILTERS });
  const subCategories = useRealSubCategories(categoryId);
  const realSubCategories = subCategories.data ?? [];

  const sidebarItems = [ALL_TAB, ...realSubCategories];
  // If an admin removes a selected subcategory, fall back to All immediately.
  const activeSubId = (subCategories.isPending && selectedSubId !== 'all') || sidebarItems.some((item) => item.id === selectedSubId)
    ? selectedSubId
    : sidebarItems[0]?.id ?? 'all';
  const categoryProducts = useCategoryProducts(isReal && activeSubId === 'all' ? categoryId : '', filters);
  const subProducts = useSubCategoryProducts(isReal && activeSubId !== 'all' ? activeSubId : undefined, filters);
  const activeQuery = activeSubId === 'all' ? categoryProducts : subProducts;
  const products = useMemo(() => [...new Map((activeQuery.data?.pages.flatMap(page => page.products) ?? []).map(product => [product.id, product])).values()], [activeQuery.data?.pages]);
  const facets = activeQuery.data?.pages[0]?.facets;
  const retry = () => {
    if (!isReal) return;
    void subCategories.refetch();
    void activeQuery.refetch();
  };

  return (
    <View className="flex-1 bg-white pt-safe">
      <StatusBar style="dark" />
      <CategoryDetailHeader title={label} onBack={onBack} onSearch={onSearch} />
      <View className="flex-1 flex-row">
        <SubCategorySidebar items={sidebarItems} selectedId={activeSubId} onSelect={setSelectedSubId} />
        <CategoryProductPane
          key={activeSubId}
          products={products}
          isLoading={isReal && activeQuery.isPending && activeQuery.fetchStatus !== 'idle'}
          isError={isReal && (activeQuery.isError || subCategories.isError)}
          onRetry={retry}
          previewOnly={false}
          filters={filters}
          showFilters={showFilters}
          columns={productColumns}
          bottomPadding={productBottomPadding}
          onFiltersChange={setFilters}
          serverTypes={facets?.types}
          serverBrands={facets?.brands}
          onLoadMore={() => { if (activeQuery.hasNextPage && !activeQuery.isFetching && !activeQuery.isFetchNextPageError) void activeQuery.fetchNextPage({ cancelRefetch: false }); }}
          loadingMore={activeQuery.isFetchingNextPage}
        />
      </View>
    </View>
  );
}
