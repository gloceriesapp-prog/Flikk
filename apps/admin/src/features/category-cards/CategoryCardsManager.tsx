'use client';

import { useEffect, useState } from 'react';
import { FRAME_FROM, FRAME_TO, TALL_MAX_CARDS, type SlidingCard, type SlidingRow } from '../../../../../packages/home-content/slidingBanners.js';
import { FIELD, LABEL } from '../home-fields/HomeFields';
import { moved } from '../sliding-banners/RowEditor';
import { fetchSpotlightCardsAdmin } from '../spotlight-cards/api';
import type { SpotlightCardsAdminResponse } from '../spotlight-cards/types';
import { CardsPreview } from './CardsPreview';
import { CategoryCardFields } from './CategoryCardFields';
import { MEAT_STARTER, STORY_TAB, newCard, newCardRow, newStoryRow, rowFor } from './rows';

export function CategoryCardsManager() {
  const [rows, setRows] = useState<SlidingRow[] | null>(null);
  const [options, setOptions] = useState<SpotlightCardsAdminResponse | null>(null);
  const [revision, setRevision] = useState<string | null>(null);
  const [tabId, setTabId] = useState('');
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
      .then(([saved, lists]) => { setRows(saved.rows); setRevision(saved.updatedAt); setOptions(lists); setTabId(STORY_TAB.id); })
      .catch((err: Error) => setMessage(err.message || 'Could not load.'));
  }, []);

  if (!rows || !options) return <p className="p-6 text-sm text-muted">{message || 'Loading…'}</p>;

  const tabs = [STORY_TAB, ...options.tabs];
  const tab = tabs.find((item) => item.id === tabId);
  const story = tabId === STORY_TAB.id;
  const saved = rowFor(rows, tabId);
  const row = saved ?? (story ? newStoryRow() : newCardRow(tabId));
  // Only this category's row changes; every other saved row goes back as it was.
  const update = (next: Partial<SlidingRow>) => {
    const changed = { ...row, ...next };
    setRows(saved ? rows.map((item) => (item.id === saved.id ? changed : item)) : [...rows, changed]);
    setMessage('');
  };
  const setCards = (cards: SlidingCard[]) => update({ cards });

  async function save() {
    setBusy(true);
    // A row with no cards is removed, so the app goes back to what it showed before.
    const keep = rows!.filter((item) => item.layout !== 'tall' || item.cards.length);
    const res = await fetch('/api/sliding-banners', {
      method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Content-Revision': revision ?? 'new' }, body: JSON.stringify({ rows: keep }),
    }).catch(() => null);
    const data = (res ? await res.json().catch(() => ({})) : {}) as { rows?: SlidingRow[]; updatedAt?: string; error?: string };
    if (res?.ok && data.rows) { setRows(data.rows); setRevision(data.updatedAt ?? null); setMessage('Saved. The app updates within a minute.'); }
    else setMessage(data.error ?? 'Could not save.');
    setBusy(false);
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 pb-10">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink">Quick category cards</h1>
        <p className="mt-1 text-sm text-muted">Small upright cards that slide sideways. Choose where they show, then add each card and where it opens.</p>
      </div>
      <label className={LABEL}>Where
        <select className={FIELD} value={tabId} onChange={(e) => { setTabId(e.target.value); setMessage(''); }}>
          {tabs.map((item) => <option key={item.id} value={item.id}>{item.name}{rowFor(rows, item.id)?.cards.length ? ` · ${rowFor(rows, item.id)!.cards.length} cards` : ''}</option>)}
        </select>
      </label>
      {tab ? (
        <section className="flex flex-col gap-4 rounded-2xl border border-border bg-white p-5">
          <label className="flex items-center gap-2 text-sm font-semibold text-ink">
            <input type="checkbox" checked={row.enabled} onChange={(e) => update({ enabled: e.target.checked })} /> Show these cards{story ? '' : ` on ${tab.name}`}
          </label>
          {story && (
            <div className="flex flex-wrap gap-4">
              <label className={LABEL}>Border colour, top<input type="color" className="h-9 w-20" value={row.frameFrom ?? FRAME_FROM} onChange={(e) => update({ frameFrom: e.target.value })} /></label>
              <label className={LABEL}>Border colour, bottom<input type="color" className="h-9 w-20" value={row.frameTo ?? FRAME_TO} onChange={(e) => update({ frameTo: e.target.value })} /></label>
            </div>
          )}
          {row.cards.length ? <CardsPreview cards={row.cards} frame={story ? [row.frameFrom ?? FRAME_FROM, row.frameTo ?? FRAME_TO] : undefined} /> : <p className="text-sm text-muted">{story ? 'No cards yet. The app shows your shop categories here until you save your own.' : 'No cards yet. The app shows this category as it does today.'}</p>}
          {!row.cards.length && /meat/i.test(tab.name) && (
            <button type="button" className="self-start rounded-lg border border-border px-3 py-2 text-sm" onClick={() => setCards(MEAT_STARTER.map((card) => ({ ...card })))}>
              Start with the 3 main Meat cards (then add their pictures)
            </button>
          )}
          {row.cards.map((card, index) => (
            <div key={index} className="flex flex-col gap-3 rounded-xl border border-border p-4">
              <CategoryCardFields card={card} options={options} onError={setMessage}
                onChange={(next) => setCards(row.cards.map((item, i) => (i === index ? { ...item, ...next } : item)))} />
              <div className="flex gap-3 text-xs text-muted">
                <button type="button" disabled={index === 0} onClick={() => setCards(moved(row.cards, index, -1))}>Move left</button>
                <button type="button" disabled={index === row.cards.length - 1} onClick={() => setCards(moved(row.cards, index, 1))}>Move right</button>
                <button type="button" className="text-red-600" onClick={() => setCards(row.cards.filter((_, i) => i !== index))}>Remove card</button>
              </div>
            </div>
          ))}
          {row.cards.length < TALL_MAX_CARDS && <button type="button" className="self-start rounded-lg border border-border px-3 py-2 text-sm" onClick={() => setCards([...row.cards, newCard()])}>Add card</button>}
        </section>
      ) : null}
      {message ? <p role="status" className="text-sm text-ink">{message}</p> : null}
      <button type="button" disabled={busy || !tab} onClick={() => void save()} className="self-start rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving…' : 'Save'}</button>
    </div>
  );
}
