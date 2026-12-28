'use client';

// What the list needs beyond the rows themselves to say Live or Hidden: which
// pages are turned off in Page builder, and the festival switch.
import { useCallback, useEffect, useState } from 'react';

export interface FestivalState { enabled: boolean; title: string }

async function read<T>(url: string): Promise<T> {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error('Could not check which categories are live.');
  return response.json() as Promise<T>;
}

export function useQuickCategoryState() {
  const [offPages, setOffPages] = useState<ReadonlySet<string>>(new Set());
  const [festival, setFestival] = useState<FestivalState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const reload = useCallback(async () => {
    try {
      const [pages, greeting] = await Promise.all([
        read<{ id: string; enabled?: boolean }[]>('/api/home-content'),
        read<{ tab_enabled?: boolean; tab_title?: string }>('/api/festival-greeting'),
      ]);
      setOffPages(new Set(pages.filter(page => page.enabled === false).map(page => page.id)));
      setFestival({ enabled: greeting.tab_enabled === true, title: greeting.tab_title ?? '' });
      setError(null);
      setReady(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not check which categories are live.');
    }
  }, []);

  useEffect(() => { void Promise.resolve().then(reload); }, [reload]);
  return { offPages, festival, ready, error, reload };
}
