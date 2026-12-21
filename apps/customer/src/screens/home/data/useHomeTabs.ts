// Real, admin-added Home tabs (GET /home-tabs, backend/src/routes/homeTabs.ts)
// — every tab after the permanent All tab, managed from admin's own Home
// Categories screen (plus Home Tab Content for Groceries/Fresh/Regional). Deliberately separate from
// useCategorySections.ts (categories/category_sections) — same isolation
// this whole home_tabs/home_tab_tiles system was built for.
// Banners are the "ads and poster for different category" ask — a tab's
// own promo poster image(s), rendered via PosterBanner.tsx. Image only, no
// badge/heading/subheading text — per an explicit ask to drop the text
// entirely.

import { withUdupiQuickCategory } from './udupiTab';
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../../api/client';
import { useHomeContent } from '../content/useHomeContent';
import { mergeManagedTabs } from '../content/mergeTabs';
import type { HomeContentKey } from '../content/contracts';
import { DISABLED_FESTIVAL_TAB, withFestivalHomeTab, type FestivalTabConfig } from '../festival/data';
import { useFestivalGreeting } from '../festival/greeting/useFestivalGreeting';

// Admin links a tile to a real category/subcategory (home_tab_tiles.link_*,
// migration 097). categoryId is the parent category CategoryDetail opens.
export interface HomeTabTileLink {
  type: 'category' | 'subcategory';
  id: string;
  categoryId: string;
}

export interface RemoteHomeTabTile {
  id: string;
  name: string;
  imageUrl?: string;
  link?: HomeTabTileLink;
}

export interface RemoteHomeTabBanner {
  id: string;
  imageUrl: string;
}

export interface RemoteHomeTab {
  headerImageUrl?: string;
  quickCategory?: { visible: boolean | null; order: number | null; configured: boolean; link?: HomeTabTileLink };
  id: string;
  name: string;
  // The tab's own card artwork on Home's Quick categories grid
  // (home_tabs.image_url, admin Home tabs & tiles → "Card image").
  imageUrl?: string;
  tiles: RemoteHomeTabTile[];
  banners: RemoteHomeTabBanner[];
  contentKey?: HomeContentKey;
  label?: string;
  // Set on the admin festival tab only (festival/data.ts withFestivalHomeTab).
  festival?: FestivalTabConfig;
}

interface ApiHomeTab {
  quick_category?: { visible: boolean | null; order: number | null; configured: boolean; link?: { type: 'category' | 'subcategory'; id: string; category_id: string } | null };
  id: string;
  name: string;
  image_url: string | null;
  tiles: { id: string; name: string; image_url: string | null; link?: { type: 'category' | 'subcategory'; id: string; category_id: string } | null }[];
  banners: { id: string; image_url: string }[];
}

export function useHomeTabs() {
  const content = useHomeContent();
  const greeting = useFestivalGreeting();
  const query = useQuery({
    staleTime: 300_000,
    gcTime: 30 * 60_000,
    queryKey: ['home-tabs'],
    queryFn: async () => {
      const rows = await apiRequest<ApiHomeTab[]>('/home-tabs', { auth: false });
      return rows.map(
        (row): RemoteHomeTab => ({
          id: row.id,
          name: row.name,
          imageUrl: row.image_url ?? undefined,
          quickCategory: row.quick_category ? { ...row.quick_category,
            link: row.quick_category.link ? { type: row.quick_category.link.type, id: row.quick_category.link.id, categoryId: row.quick_category.link.category_id } : undefined } : undefined,
          tiles: row.tiles.map((t) => ({ id: t.id, name: t.name, imageUrl: t.image_url ?? undefined,
            link: t.link ? { type: t.link.type, id: t.link.id, categoryId: t.link.category_id } : undefined })),
          banners: row.banners.map((b) => ({ id: b.id, imageUrl: b.image_url })),
        }),
      );
    },
  });
  // Preserve tab objects during selection renders. Rebuilding these objects
  // invalidates the deferred browse boundary and remounts unchanged shelves.
  const data = useMemo(() => withFestivalHomeTab(
    withUdupiQuickCategory(mergeManagedTabs(query.data ?? [], content.data), content.data),
    greeting.data?.tab ?? DISABLED_FESTIVAL_TAB,
    content.data?.find(row => row.tabKey === 'festivals')?.content.enabled ?? true,
  ), [query.data, content.data, greeting.data?.tab]);
  return {
    ...query,
    data,
    // Dedicated category routes resolve IDs against both sources. A missing
    // managed tab is not "removed" while its content config is still loading.
    isResolvingTabs: query.isPending || content.isPending || greeting.isPending,
    hasTabLoadError: query.isError || content.isError,
    retryTabs: () => {
      void query.refetch();
      void content.refetch();
      void greeting.refetch();
    },
  };
}
