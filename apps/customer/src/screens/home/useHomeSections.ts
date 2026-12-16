// GET /home/sections (public) — admin-driven Home layout: per-section enabled
// flag, order (sortIndex), title/subtitle overrides, and an optional bg color.
// Same apiRequest + react-query convention as useFestivalGreeting.
//
// The renderer (AllTabSections) treats this as an OVERLAY on its own code-level
// section registry: a row's config tweaks a section that already exists in
// code; a section with no row falls back to code defaults. So the layout never
// breaks if the fetch fails or a new code section has no row yet.
import type { HomeProductLayout } from '../../../../../packages/home-content/sectionLayout.js';
import { useQuery } from '@tanstack/react-query';
import type { BandTheme } from './content/contracts';
import { apiRequest } from '../../api/client';
import { parseHomeSections } from './content/sectionConfig';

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
  const query = useQuery({
    staleTime: 300_000,
    gcTime: 30 * 60_000,
    queryKey: ['home', 'sections'],
    queryFn: async () => parseHomeSections(await apiRequest<unknown>('/home/sections', { auth: false })),
    select: parseHomeSections, // Validate restored snapshots as well as network responses.
    refetchOnReconnect: 'always',
  });
  return query;
}
