import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../api/client';
import type { ApiProduct } from '../../../api/products';
import { collectionSidebar, type CollectionCategory } from './collectionSidebar';
import {useLocationStore} from '../../../store/useLocationStore';

interface CategoryRow { id: string; name: string; image_url?: string | null; source_categories?:string[]; legacy_ids?:string[] }
// Resolve labels from the catalogue, never from a tile's legacy ID or its title.
export function useCollectionCategories(products: ApiProduct[], allowedIds: string[]) {
  const client = useQueryClient();
  const location=useLocationStore(s=>s.location);
  const parents = [...new Set(products.map(product => product.category))].sort();
  const query = useQuery({
    queryKey: ['category-detail', 'collection-sidebar-v3', parents, [...allowedIds].sort(),location?.latitude,location?.longitude],
    enabled: parents.length > 0,
    staleTime: 60_000,
    queryFn: async () => {
      const categories = await client.fetchQuery({ queryKey: ['catalogue', 'parent-categories','eight-pages-v2'], staleTime: 300_000,
        queryFn: () => apiRequest<CategoryRow[]>('/categories', { auth: false }) });
      const groups = await Promise.all(categories.filter(category => parents.includes(category.name)||category.source_categories?.some(name=>parents.includes(name))).map(category =>
        client.fetchQuery({ queryKey: ['category-detail', 'subcategories-with-parent', category.id,'sidebar-v2',location?.latitude,location?.longitude], staleTime: 60_000,
          queryFn: async () => (await apiRequest<CategoryRow[]>(`/categories/${category.id}/subcategories`, { auth: false }))
            .map((row): CollectionCategory => ({ id: row.id, label: row.name, parentId: category.id, imageUrl: row.image_url ?? undefined,legacyIds:row.legacy_ids })) })));
      return groups.flat();
    },
  });
  return { ...query, data: query.data ? collectionSidebar(products, query.data, allowedIds) : undefined };
}
