import { useQueries } from '@tanstack/react-query';
import { useLocationStore } from '../../../store/useLocationStore';
import { subCategoriesQuery } from '../../category-detail/useRealCategoryDetail';
import { CATEGORY_PAGES } from '../../../../../../packages/category-navigation/pages.cjs';
import { MEAT_EXTRAS, MEAT_GROUPS, MEAT_PAGE_IDS, meatGroupCount, meatGroupSidebar } from './meatGroups';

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
        // Single subcategories that also get their own card after the three.
        extras: MEAT_EXTRAS.flatMap(([pageName, groupName]) => {
          const page = CATEGORY_PAGES.find(item => item.name === pageName);
          const id = page?.groups.find(group => group.name === groupName)?.id;
          const row = rows.find(item => item.id === id && (item.itemCount ?? 1) > 0);
          return page && row ? [{ id: row.id, pageId: page.id, title: groupName, imageUrl: row.imageUrl }] : [];
        }),
        groups: MEAT_GROUPS.map(group => {
          const sidebar = meatGroupSidebar(group.key, rows);
          return { ...group, sidebar, count: isPending ? undefined : meatGroupCount(sidebar),
            imageUrl: sidebar.find(row => row.imageUrl)?.imageUrl };
        }),
      };
    },
  });
}
