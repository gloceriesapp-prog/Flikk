// GET /home/sections (public) — admin-driven Home layout: per-section enabled
// flag, order (sortIndex), title/subtitle overrides, and an optional bg color.
// Same apiRequest + react-query convention as useFestivalGreeting.
//
// The renderer (AllTabSections) treats this as an OVERLAY on its own code-level
// section registry: a row's config tweaks a section that already exists in
// code; a section with no row falls back to code defaults. So the layout never
// breaks if the fetch fails or a new code section has no row yet.
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { HomeProductLayout } from '../../../../../packages/home-content/sectionLayout.js';
import { useQuery } from '@tanstack/react-query';
import type { BandTheme } from './content/contracts';
import { apiRequest } from '../../api/client';
import { parseHomeSections } from './content/sectionConfig';

export const HOME_SECTIONS_CACHE_KEY = 'gloceries:home-sections:v1';

let cachedHomeSections: HomeSectionConfig[] | undefined;

export async function loadCachedHomeSections(): Promise<HomeSectionConfig[] | undefined> {
  if (cachedHomeSections) return cachedHomeSections;
  try {
    const raw = await AsyncStorage.getItem(HOME_SECTIONS_CACHE_KEY);
    if (!raw) return undefined;
    const parsed = parseHomeSections(JSON.parse(raw));
    cachedHomeSections = parsed;
    return parsed;
  } catch {
    return undefined;
  }
}

export async function saveCachedHomeSections(sections: HomeSectionConfig[]): Promise<void> {
  cachedHomeSections = sections;
  try {
    await AsyncStorage.setItem(HOME_SECTIONS_CACHE_KEY, JSON.stringify(sections));
  } catch {
    // Non-critical offline shell cache.
  }
}

/** @internal Exposed for tests to clear module-level snapshot state. */
export function resetHomeSectionsMemoryCache(): void {
  cachedHomeSections = undefined;
}

export interface HomeSectionConfig {
  key: string;
  title: string | null;
  subtitle: string | null;
  enabled: boolean;
  sortIndex: number;
  bgColor: string | null;
  bannerImageUrl?: string | null;
  displayLayout?: HomeProductLayout | null;
  sourceCategoryId?: string;
  // Founder-made product section (key custom-xxxxxx) and rails that show only
  // their hand-picked products — see sections/useHomePicks.ts.
  custom?: boolean;
  pinnedOnly?: boolean;
  // Designed band: preset theme, else bgColor; textColor for the heading.
  band?: boolean;
  bandTheme?: BandTheme | null;
  textColor?: string | null;
  viewAllColor?: string | null;
}

export function useHomeSections() {
  const [offlineFallback, setOfflineFallback] = useState<HomeSectionConfig[] | undefined>(() => cachedHomeSections);
  useEffect(() => {
    if (cachedHomeSections) return;
    let active = true;
    void loadCachedHomeSections().then((sections) => {
      if (active && sections) setOfflineFallback(sections);
    });
    return () => { active = false; };
  }, []);

  const query = useQuery({
    staleTime: 300_000,
    gcTime: 30 * 60_000,
    queryKey: ['home', 'sections'],
    queryFn: async () => {
      const parsed = parseHomeSections(await apiRequest<unknown>('/home/sections', { auth: false }));
      void saveCachedHomeSections(parsed);
      return parsed;
    },
    placeholderData: (previous) => previous ?? offlineFallback,
    select: parseHomeSections, // Validate restored snapshots as well as network responses.
    refetchOnReconnect: 'always',
  });
  return query;
}
