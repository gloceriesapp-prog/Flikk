// Maps between the real public.home_tabs/home_tab_tiles rows and this
// dashboard's HomeTab/HomeTabTile types (lib/types.ts), plus the two
// reads the Home Categories page needs. The tab list uses an authenticated
// Admin endpoint so disabled entries remain editable; tile reads retain
// their existing public RLS policy. Writes
// live in app/api/home-tabs/* and app/api/home-tab-tiles/* instead, same
// rationale as lib/supabase/categories.ts's own note.

import { supabase } from './client';
import type { HomeTab, HomeTabBanner, HomeTabTile, HomeTabTileLinkType } from '../types';

export interface HomeTabRow {
  id: string;
  name: string;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
  section_id?: string | null;
  show_in_quick_categories?: boolean | null;
  quick_sort_order?: number | null;
  quick_category_id?: string | null;
  quick_subcategory_id?: string | null;
}

export interface HomeTabTileRow {
  id: string;
  home_tab_id: string;
  name: string;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
  link_type: HomeTabTileLinkType | null;
  link_id: string | null;
}

export const HOME_TAB_SELECT = 'id, name, image_url, sort_order, is_active, section_id, show_in_quick_categories, quick_sort_order, quick_category_id, quick_subcategory_id';
export const HOME_TAB_TILE_SELECT = 'id, home_tab_id, name, image_url, sort_order, is_active, link_type, link_id';

export function mapRowToHomeTab(row: HomeTabRow): HomeTab {
  return { id: row.id, name: row.name, imageUrl: row.image_url ?? undefined, sortOrder: row.sort_order, isActive: row.is_active, sectionId: row.section_id ?? null, showInQuickCategories: row.show_in_quick_categories ?? null, quickSortOrder: row.quick_sort_order ?? null, quickCategoryId: row.quick_category_id ?? null, quickSubcategoryId: row.quick_subcategory_id ?? null };
}

export function mapRowToHomeTabTile(row: HomeTabTileRow): HomeTabTile {
  return {
    id: row.id,
    homeTabId: row.home_tab_id,
    name: row.name,
    imageUrl: row.image_url ?? undefined,
    sortOrder: row.sort_order,
    isActive: row.is_active,
    linkType: row.link_type ?? null,
    linkId: row.link_id ?? null,
  };
}

export async function fetchHomeTabs(): Promise<HomeTab[]> {
  const response = await fetch('/api/home-tabs', { cache: 'no-store' });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'Could not load Quick categories.');
  return data as HomeTab[];
}

export async function fetchHomeTabTiles(homeTabId: string): Promise<HomeTabTile[]> {
  const { data, error } = await supabase
    .from('home_tab_tiles')
    .select(HOME_TAB_TILE_SELECT)
    .eq('home_tab_id', homeTabId)
    .order('sort_order')
    .order('name');
  if (error) throw error;
  return (data as HomeTabTileRow[]).map(mapRowToHomeTabTile);
}

export interface HomeTabBannerRow {
  id: string;
  home_tab_id: string;
  image_url: string;
  sort_order: number;
  is_active: boolean;
}

export const HOME_TAB_BANNER_SELECT = 'id, home_tab_id, image_url, sort_order, is_active';

export function mapRowToHomeTabBanner(row: HomeTabBannerRow): HomeTabBanner {
  return {
    id: row.id,
    homeTabId: row.home_tab_id,
    imageUrl: row.image_url,
    sortOrder: row.sort_order,
    isActive: row.is_active,
  };
}

export async function fetchHomeTabBanners(homeTabId: string): Promise<HomeTabBanner[]> {
  const { data, error } = await supabase
    .from('home_tab_banners')
    .select(HOME_TAB_BANNER_SELECT)
    .eq('home_tab_id', homeTabId)
    .order('sort_order');
  if (error) throw error;
  return (data as HomeTabBannerRow[]).map(mapRowToHomeTabBanner);
}
