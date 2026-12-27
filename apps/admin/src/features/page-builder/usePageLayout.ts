'use client';

import { useCallback, useEffect, useState } from 'react';
import type { PageLayout } from '../../../../../packages/home-content/pageLayout.js';
import type { SlidingRow } from '../../../../../packages/home-content/slidingBanners.js';
import { fetchSpotlightCardsAdmin } from '../spotlight-cards/api';
import type { SpotlightCardsAdminResponse } from '../spotlight-cards/types';

interface Page { screen: string; rows: SlidingRow[]; layout: PageLayout; updatedAt: string | null }
const EMPTY: PageLayout = { order: [], hidden: [] };
const same = (a: Page, b: Page) => JSON.stringify([a.rows, a.layout]) === JSON.stringify([b.rows, b.layout]);

/** The card rows and block order of one page, saved apart from its sections. */
export function usePageLayout(screen: string) {
  const [saved, setSaved] = useState<Page | null>(null);
  const [draft, setDraft] = useState<Page | null>(null);
  const [options, setOptions] = useState<SpotlightCardsAdminResponse | null>(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!screen) return;
    let active = true;
    Promise.all([
      fetch(`/api/page-layout?screen=${encodeURIComponent(screen)}`, { cache: 'no-store' }).then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        return data as Omit<Page, 'screen'>;
      }),
      fetchSpotlightCardsAdmin(),
    ])
      .then(([page, lists]) => {
        if (!active) return;
        setSaved({ ...page, screen });
        setDraft({ ...page, screen });
        setOptions(lists);
        setError('');
      })
      .catch((err: Error) => { if (active) setError(err.message || 'Could not load the page layout.'); });
    return () => { active = false; };
  }, [screen, version]);

  // A page for another tab is never shown or saved under this one.
  const page = draft?.screen === screen ? draft : null;
  const dirty = Boolean(page && saved?.screen === screen && !same(page, saved));
  const update = (next: Partial<Pick<Page, 'rows' | 'layout'>>) => setDraft((current) => current && { ...current, ...next });

  const save = useCallback(async () => {
    if (!draft || draft.screen !== screen) return;
    const res = await fetch('/api/page-layout', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? 'Could not save the page layout.');
    const next = { ...draft, rows: data.rows as SlidingRow[], updatedAt: data.updatedAt as string };
    setSaved(next);
    setDraft(next);
  }, [draft, screen]);

  return {
    ready: Boolean(page && options), rows: page?.rows ?? [], layout: page?.layout ?? EMPTY, options, error, dirty, update, save,
    reload: () => setVersion((value) => value + 1),
  };
}
