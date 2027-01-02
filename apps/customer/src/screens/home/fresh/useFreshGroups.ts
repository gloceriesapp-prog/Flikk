import { useQuery } from '@tanstack/react-query';
import { useLocationStore } from '../../../store/useLocationStore';
import { subCategoriesQuery } from '../../category-detail/useRealCategoryDetail';
import { FRESH_GROUP_KEYS, FRESH_PAGE_ID, freshGroupSidebar } from './freshGroups';

// Shares the category page's own sidebar cache, so a card's count and the page
// it opens come from one response.
export function useFreshGroups() {
  const location = useLocationStore(state => state.location);
  const { data, isPending, isError } = useQuery(subCategoriesQuery(FRESH_PAGE_ID, location));
  return {
    isPending,
    isError,
    groups: FRESH_GROUP_KEYS.map(key => {
      const sidebar = freshGroupSidebar(key, data ?? []);
      return {
        key, sidebar,
        count: isPending ? undefined : sidebar.reduce((sum, row) => sum + (row.itemCount ?? 0), 0),
        imageUrl: sidebar.find(row => row.imageUrl)?.imageUrl,
      };
    }),
  };
}
