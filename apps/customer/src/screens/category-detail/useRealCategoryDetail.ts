import { keepPreviousData, queryOptions, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../api/client';
import { mapApiProduct, type ApiProduct } from '../../api/products';
import { useLocationStore } from '../../store/useLocationStore';
import type { DetailSubCategory } from './types';
import { DEFAULT_FILTERS, isRealCategoryId, type ProductFilters } from './filters/productFilters';
interface ApiSubCategory { id: string; name: string; image_url: string | null; item_count?:number; page_name?:string; page_image_url?:string|null; legacy_ids?:string[] }
type Location = { latitude: number; longitude: number } | null;
export function subCategoriesQuery(categoryId: string, location: Location) {
  return queryOptions({ queryKey: ['category-detail', 'subcategories', categoryId, 'grouped-sidebar-v2',location?.latitude,location?.longitude], enabled: !!location && isRealCategoryId(categoryId), staleTime: 60000,
    queryFn: async () => (await apiRequest<ApiSubCategory[]>(`/categories/${categoryId}/subcategories`, { auth: false }))
      .map((row): DetailSubCategory => ({ id: row.id, label: row.name, imageUrl: row.image_url ?? undefined,itemCount:row.item_count,pageLabel:row.page_name,pageImageUrl:row.page_image_url??undefined,legacyIds:row.legacy_ids })) });
}
export function useRealSubCategories(categoryId: string) {
  const location=useLocationStore(s=>s.location);
  return useQuery(subCategoriesQuery(categoryId, location));
}
interface BrowsePage { products: ApiProduct[]; nextCursor: string | null; facets: { types: string[]; brands: string[] } }
function useProducts(categoryId: string | undefined, subcategoryId: string | undefined, filters: ProductFilters) {
  const location = useLocationStore(s => s.location);
  return useInfiniteQuery({
    queryKey: ['category-detail', 'products', categoryId, subcategoryId, filters, location?.latitude, location?.longitude, 'grouped-sidebar-v1'],
    enabled: Boolean(location && (isRealCategoryId(categoryId ?? '') || isRealCategoryId(subcategoryId ?? ''))),
    staleTime: 60_000, gcTime: 30 * 60_000,
    placeholderData: keepPreviousData,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) => {
      const params = new URLSearchParams({ sort: filters.sort, type: filters.type, brand: filters.brand,
        veg: filters.vegOnly ? '1' : '0', deals: filters.dealsOnly ? '1' : '0' });
      if (categoryId) params.set('category', categoryId);
      if (subcategoryId) params.set('subcategory', subcategoryId);
      if (pageParam) params.set('after', pageParam);
      const page = await apiRequest<BrowsePage>(`/browse/category?${params}`, { auth: false, signal });
      return { ...page, products: page.products.map(mapApiProduct) };
    },
    getNextPageParam: page => page.nextCursor ?? undefined,
  });
}
export const useCategoryProducts = (id: string, filters = DEFAULT_FILTERS) => useProducts(id || undefined, undefined, filters);
export const useSubCategoryProducts = (id: string | undefined, filters = DEFAULT_FILTERS) => useProducts(undefined, id, filters);
