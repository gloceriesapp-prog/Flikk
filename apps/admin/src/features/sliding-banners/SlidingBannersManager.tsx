'use client';

import { useEffect, useState } from 'react';
import { SLIDING_ALL_SCREEN, SLIDING_MAX_ROWS, type SlidingRow } from '../../../../../packages/home-content/slidingBanners.js';
import { fetchSpotlightCardsAdmin } from '../spotlight-cards/api';
import type { SpotlightCardsAdminResponse } from '../spotlight-cards/types';
import { moved, RowEditor } from './RowEditor';

const newRow = (): SlidingRow => ({ id: `row-${Date.now().toString(36)}`, enabled: true, order: 0, screen: SLIDING_ALL_SCREEN, placement: 'category-cards', seconds: 3, cards: [] });

export function SlidingBannersManager() {
  const [rows, setRows] = useState<SlidingRow[] | null>(null);
  // Edited on the Quick category cards page; kept as they are here.
  const [cardRows, setCardRows] = useState<SlidingRow[]>([]);
  const [options, setOptions] = useState<SpotlightCardsAdminResponse | null>(null);
  const [revision, setRevision] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const show = (all: SlidingRow[]) => {
    setRows(all.filter((row) => row.layout !== 'tall'));
    setCardRows(all.filter((row) => row.layout === 'tall'));
  };

  useEffect(() => {
    Promise.all([
      fetch('/api/sliding-banners', { cache: 'no-store' }).then(async (res) => {
        if (!res.ok) throw new Error('Could not load the banners.');
        return (await res.json()) as { rows: SlidingRow[]; updatedAt: string | null };
      }),
      fetchSpotlightCardsAdmin(),
    ])
      .then(([saved, lists]) => { show(saved.rows); setRevision(saved.updatedAt); setOptions(lists); })
      .catch((err: Error) => setMessage(err.message || 'Could not load.'));
  }, []);

  if (!rows || !options) return <p className="p-6 text-sm text-muted">{message || 'Loading…'}</p>;

  const change = (next: SlidingRow[]) => { setRows(next); setMessage(''); };

  async function save() {
    setBusy(true);
    const res = await fetch('/api/sliding-banners', {
      method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Content-Revision': revision ?? 'new' }, body: JSON.stringify({ rows: [...rows!, ...cardRows] }),
    }).catch(() => null);
    const data = (res ? await res.json().catch(() => ({})) : {}) as { rows?: SlidingRow[]; updatedAt?: string; error?: string };
    if (res?.ok && data.rows) { show(data.rows); setRevision(data.updatedAt ?? null); setMessage('Saved. The app updates within a minute.'); }
    else setMessage(data.error ?? 'Could not save.');
    setBusy(false);
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 pb-10">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink">Sliding banners</h1>
        <p className="mt-1 text-sm text-muted">Rows of large cards that slide sideways, on Home or on any quick category. Small upright cards are under Quick category cards.</p>
      </div>
      {rows.map((row, index) => (
        <section key={row.id} className="flex flex-col gap-4 rounded-2xl border border-border bg-white p-5">
          <div className="flex items-center gap-4 text-sm">
            <label className="flex items-center gap-2 font-semibold text-ink">
              <input type="checkbox" checked={row.enabled} onChange={(e) => change(rows.map((r, i) => (i === index ? { ...r, enabled: e.target.checked } : r)))} /> Row {index + 1}: show
            </label>
            <span className="ml-auto flex gap-3 text-xs text-muted">
              <button type="button" disabled={index === 0} onClick={() => change(moved(rows, index, -1))}>Move up</button>
              <button type="button" disabled={index === rows.length - 1} onClick={() => change(moved(rows, index, 1))}>Move down</button>
              <button type="button" className="text-red-600" onClick={() => change(rows.filter((_, i) => i !== index))}>Remove row</button>
            </span>
          </div>
          <RowEditor row={row} options={options} onError={setMessage} onChange={(next) => change(rows.map((r, i) => (i === index ? { ...r, ...next } : r)))} />
        </section>
      ))}
      {rows.length < SLIDING_MAX_ROWS && <button type="button" className="self-start rounded-lg border border-border px-3 py-2 text-sm" onClick={() => change([...rows, newRow()])}>Add row</button>}
      {message ? <p role="status" className="text-sm text-ink">{message}</p> : null}
      <button type="button" disabled={busy} onClick={() => void save()} className="self-start rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving…' : 'Save'}</button>
    </div>
  );
}
