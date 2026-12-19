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
  // A fixed sidebar (no All) in place of the category's own, e.g. a Meat tile.
  groups?: DetailSubCategory[];
  groupsLoading?: boolean;
  showFilters?: boolean;
  productColumns?: number;
  productBottomPadding?: number;
  categoryId: string;
  label: string;
  onBack: () => void;
  onSearch: () => void;
}

export function CategoryDetailContent({
  categoryId, label, initialSubcategoryId, groups, groupsLoading = false, onBack, onSearch, showFilters = true, productColumns, productBottomPadding,
}: ContentProps) {
  useLanguageRender();
  const [selectedSubId, setSelectedSubId] = useState(initialSubcategoryId ?? 'all');
  const isReal = isRealCategoryId(categoryId);
  const [filters, setFilters] = useState<ProductFilters>({ ...DEFAULT_FILTERS });
  const subCategories = useRealSubCategories(groups ? '' : categoryId);
  const realSubCategories = subCategories.data ?? [];
  const sidebarLoading = groups ? groupsLoading : subCategories.isPending;

  const sidebarItems: DetailSubCategory[] = groups ?? [
    {...ALL_TAB,imageUrl:realSubCategories[0]?.pageImageUrl},
    ...realSubCategories,
  ];
  // Honour a direct subgroup link while its labels load. Once loaded, a
  // removed/ineligible subgroup falls back to All without another screen.
  const selectedItem=sidebarItems.find(item=>item.id===selectedSubId||item.legacyIds?.includes(selectedSubId));
  const activeSubId = sidebarLoading ? selectedSubId : selectedItem?.id ?? sidebarItems[0]?.id ?? 'all';
  const browsingCategory = !groups && activeSubId === 'all';
  const appliedFilters = filters;
  const categoryProducts = useCategoryProducts(isReal && browsingCategory ? categoryId : '', appliedFilters);
  const subProducts = useSubCategoryProducts(isReal && !browsingCategory ? activeSubId : undefined, appliedFilters);
  const activeQuery = browsingCategory ? categoryProducts : subProducts;
  const changeFilters = (next: ProductFilters) => setFilters(next);
  const selectSubcategory = (id: string) => setSelectedSubId(id);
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
      <CategoryDetailHeader title={groups ? label : realSubCategories[0]?.pageLabel??label} onBack={onBack} onSearch={onSearch} />
      <View className="flex-1 flex-row">
        {(sidebarItems.length > 1||(isReal&&sidebarLoading)) && <SubCategorySidebar items={sidebarItems} selectedId={activeSubId} onSelect={selectSubcategory} bottomPadding={productBottomPadding} loading={sidebarLoading} />}
        <CategoryProductPane
          key={activeSubId}
          products={products}
          isLoading={(groups && groupsLoading) || (isReal && activeQuery.isPending && activeQuery.fetchStatus !== 'idle')}
          isError={isReal && (activeQuery.isError || subCategories.isError)}
          onRetry={retry}
          previewOnly={false}
          filters={appliedFilters}
          showFilters={showFilters}
          columns={productColumns}
          bottomPadding={productBottomPadding}
          onFiltersChange={changeFilters}
          serverTypes={facets?.types}
          serverBrands={facets?.brands}
          onLoadMore={() => { if (activeQuery.hasNextPage && !activeQuery.isFetching && !activeQuery.isFetchNextPageError) void activeQuery.fetchNextPage({ cancelRefetch: false }); }}
          loadingMore={activeQuery.isFetchingNextPage}
          loadMoreError={activeQuery.isFetchNextPageError}
          onRetryMore={() => { if (!activeQuery.isFetching) void activeQuery.fetchNextPage({ cancelRefetch: false }); }}
        />
      </View>
    </View>
  );
}
