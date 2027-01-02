'use client';

// Loading and saving the card rows. Sliding banners and Category cards edit the
// same saved list, so both go through here: one revision check, one save.
import { useEffect, useState } from 'react';
import type { SlidingRow } from '../../../../../packages/home-content/slidingBanners.js';
import { fetchSpotlightCardsAdmin } from '../spotlight-cards/api';
import type { SpotlightCardsAdminResponse } from '../spotlight-cards/types';

export function useSlidingRows() {
  const [rows, setRows] = useState<SlidingRow[] | null>(null);
  const [options, setOptions] = useState<SpotlightCardsAdminResponse | null>(null);
  const [revision, setRevision] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch('/api/sliding-banners', { cache: 'no-store' }).then(async (res) => {
        if (!res.ok) throw new Error('Could not load the cards.');
        return (await res.json()) as { rows: SlidingRow[]; updatedAt: string | null };
      }),
      fetchSpotlightCardsAdmin(),
    ])
      .then(([saved, lists]) => { setRows(saved.rows); setRevision(saved.updatedAt); setOptions(lists); })
      .catch((err: Error) => setMessage(err.message || 'Could not load.'));
  }, []);

  /** Sends the whole list: the server replaces what is saved with exactly this. */
  async function save(next: SlidingRow[]) {
    setBusy(true);
    const res = await fetch('/api/sliding-banners', {
      method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Content-Revision': revision ?? 'new' }, body: JSON.stringify({ rows: next }),
    }).catch(() => null);
    const data = (res ? await res.json().catch(() => ({})) : {}) as { rows?: SlidingRow[]; updatedAt?: string; error?: string };
    if (res?.ok && data.rows) { setRows(data.rows); setRevision(data.updatedAt ?? null); setMessage('Saved. The app updates within a minute.'); }
    else setMessage(data.error ?? 'Could not save.');
    setBusy(false);
  }

  return { rows, setRows, options, message, setMessage, busy, save };
}
