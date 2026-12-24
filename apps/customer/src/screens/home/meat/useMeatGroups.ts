import { useQueries } from '@tanstack/react-query';
import { useLocationStore } from '../../../store/useLocationStore';
import { subCategoriesQuery } from '../../category-detail/useRealCategoryDetail';
import { MEAT_GROUPS, MEAT_PAGE_IDS, meatGroupCount, meatGroupSidebar } from './meatGroups';

// Shares the category pages' own sidebar cache, so a tile's count and the
// page it opens come from one response.
export function useMeatGroups() {
  const location = useLocationStore(state => state.location);
  return useQueries({
    queries: MEAT_PAGE_IDS.map(id => subCategoriesQuery(id, location)),
    combine: results => {
      const rows = results.flatMap(result => result.data ?? []);
      const isPending = results.some(result => result.isPending);
      return {
        isPending,
        isError: results.some(result => result.isError),
        groups: MEAT_GROUPS.map(group => {
          const sidebar = meatGroupSidebar(group.key, rows);
          return { ...group, sidebar, count: isPending ? undefined : meatGroupCount(sidebar),
            imageUrl: sidebar.find(row => row.imageUrl)?.imageUrl };
        }),
      };
    },
  });
}
