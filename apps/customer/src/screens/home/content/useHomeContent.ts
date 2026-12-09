import { useHomeContentTranslations } from '../../../features/language/content/useHomeContentTranslations';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../api/client';
import { isHomeContentKey, validateContent, type HomeContentRecord } from './contracts';
import { subscribePublicContentCache } from './publicContentCache';

export const HOME_SECTION_QUERY_KEYS = [
  ['home', 'sections'], ['home', 'festival-greeting'], ['home', 'festival-section'], ['home', 'seasonal-section'],
] as const;

export function useHomeContent() {
  const client = useQueryClient();
  const [active, setActive] = useState(
    AppState.currentState == null || AppState.currentState === 'active',
  );
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) =>
      setActive(state === 'active'),
    );
    return () => subscription.remove();
  }, []);
  useEffect(() => subscribePublicContentCache(client), [client]);
  const query = useQuery({
    queryKey: ['home-content'],
    queryFn: async () => {
      const rows = await apiRequest<HomeContentRecord[]>('/home/content', { auth: false });
      if (!Array.isArray(rows)) throw new Error('Home content is not configured.');
      // Validate each supported built-in or UUID-bound custom document separately.
      // A malformed page must not blank the rest of Home; keep cached content
      // on a wholly unusable response instead of replacing it with an empty UI.
      const seen = new Set<string>();
      const result: HomeContentRecord[] = [];
      for (const row of rows) {
        if (!row || typeof row !== 'object') continue;
        if (!isHomeContentKey(row.tabKey) || seen.has(row.tabKey)) continue;
        if (!Number.isSafeInteger(row.revision) || row.revision < 1) continue;
        if (row.tabKey.startsWith('custom-') && row.homeTabId !== row.tabKey.slice(7)) continue;
        try {
          const content = validateContent({
            ...row.content,
            ...(row.freshTabs ? { freshTabs: row.freshTabs } : {}),
            sections: row.content.sections.map(section => ({ ...section,
              ...(row.freshSectionPlacements?.[section.id] ? { freshPlacement: row.freshSectionPlacements[section.id] } : {}),
            })),
          });
          if (Array.isArray(row.productImagesHiddenSectionIds) && row.productImagesHiddenSectionIds.length > 0) {
            const hidden = new Set(row.productImagesHiddenSectionIds);
            content.sections = content.sections.map((section) =>
              section.kind === 'hero' && hidden.has(section.id)
                ? { ...section, showProductImages: false }
                : section,
            );
          }
          if (row.categoryCardStyles) {
            content.sections = content.sections.map((section) => {
              const style = row.categoryCardStyles?.[section.id];
              return section.kind === 'categories' && (style === 'standard' || style === 'photo')
                ? { ...section, categoryCardStyle: style }
                : section;
            });
          }
          result.push({ ...row, content });
          seen.add(row.tabKey);
        } catch {
          // Malformed tab content — drop just this tab, keep the rest.
        }
      }
      if (rows.length > 0 && result.length === 0) throw new Error('Home content response has no supported valid tabs.');
      return result;
    },
    staleTime: 300_000,
    gcTime: 30 * 60_000,
    enabled: active,
    // The shared realtime subscriber owns one foreground fallback timer.
    refetchInterval: false,
    refetchOnReconnect: 'always',
  });
  const data = useHomeContentTranslations(query.data);
  return { ...query, data };
}
