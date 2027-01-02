'use client';

import { useEffect, useState } from 'react';
import {
  FESTIVE_CARD_TITLE_MAX, FESTIVE_HEIGHTS, FESTIVE_MAX_CARDS, FESTIVE_TITLE_MAX,
  type FestiveCard, type FestivePanel,
} from '../../../../../packages/home-content/festivePanel.js';
import type { Campaigns } from '../../../../../packages/home-content/campaignCards.js';
import type { DealGrid, WelcomeStyle } from '../../../../../packages/home-content/dealGrid.js';
import { DealGridEditor } from '../deal-grid/DealGridEditor';
import { CampaignCardsEditor } from '../campaign-cards/CampaignCardsEditor';
import { Destination, FIELD, LABEL, Picture } from '../home-fields/HomeFields';
import { fetchSpotlightCardsAdmin } from '../spotlight-cards/api';
import type { SpotlightCardsAdminResponse } from '../spotlight-cards/types';

const HEADER = '#082501';
const newCard = (): FestiveCard => ({ title: '', imageUrl: '', colour: '', targetType: 'search', targetId: '', targetParentId: '' });

export function FestivePanelManager() {
  const [panel, setPanel] = useState<FestivePanel | null>(null);
  const [campaigns, setCampaigns] = useState<Campaigns | null>(null);
  const [grid, setGrid] = useState<DealGrid | null>(null);
  const [style, setStyle] = useState<WelcomeStyle>('default');
  const [options, setOptions] = useState<SpotlightCardsAdminResponse | null>(null);
  const [revision, setRevision] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch('/api/festive-panel', { cache: 'no-store' }).then(async (res) => {
        if (!res.ok) throw new Error('Could not load the panel.');
        return (await res.json()) as { panel: FestivePanel; campaigns: Campaigns; grid: DealGrid; style: WelcomeStyle; updatedAt: string | null };
      }),
      fetchSpotlightCardsAdmin(),
    ])
      .then(([saved, lists]) => { setPanel(saved.panel); setCampaigns(saved.campaigns); setGrid(saved.grid); setStyle(saved.style); setRevision(saved.updatedAt); setOptions(lists); })
      .catch((err: Error) => setMessage(err.message || 'Could not load.'));
  }, []);

  if (!panel || !campaigns || !grid || !options) return <p className="p-6 text-sm text-muted">{message || 'Loading…'}</p>;

  const patch = (next: Partial<FestivePanel>) => { setPanel({ ...panel, ...next }); setMessage(''); };
  const patchAt = (index: number, next: Partial<FestiveCard>) =>
    patch({ cards: panel.cards.map((item, i) => (i === index ? { ...item, ...next } : item)) });
  const move = (index: number, by: number) => {
    const cards = [...panel.cards];
    const [item] = cards.splice(index, 1);
    cards.splice(index + by, 0, item!);
    patch({ cards });
  };

  async function save() {
    setBusy(true);
    const res = await fetch('/api/festive-panel', {
      method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Content-Revision': revision ?? 'new' }, body: JSON.stringify({ ...panel, campaigns, grid, style }),
    }).catch(() => null);
    const data = (res ? await res.json().catch(() => ({})) : {}) as { panel?: FestivePanel; campaigns?: Campaigns; grid?: DealGrid; updatedAt?: string; error?: string };
    if (res?.ok && data.panel) { setPanel(data.panel); if (data.campaigns) setCampaigns(data.campaigns); if (data.grid) setGrid(data.grid); setRevision(data.updatedAt ?? null); setMessage('Saved. The app updates within a minute.'); }
    else setMessage(data.error ?? 'Could not save.');
    setBusy(false);
  }

  const size = (key: keyof typeof FESTIVE_HEIGHTS, label: string) => (
    <label className={LABEL}>{label} ({FESTIVE_HEIGHTS[key][0]}–{FESTIVE_HEIGHTS[key][2]})
      <input type="number" className={FIELD} min={FESTIVE_HEIGHTS[key][0]} max={FESTIVE_HEIGHTS[key][2]} value={panel[key]} onChange={(e) => patch({ [key]: Number(e.target.value) })} />
    </label>
  );
  const rowButtons = (index: number) => (
    <div className="flex gap-3 text-xs text-muted sm:col-span-2">
      <button type="button" disabled={index === 0} onClick={() => move(index, -1)}>Move up</button>
      <button type="button" disabled={index === panel.cards.length - 1} onClick={() => move(index, 1)}>Move down</button>
      <button type="button" className="text-red-600" onClick={() => patch({ cards: panel.cards.filter((_, i) => i !== index) })}>Remove</button>
    </div>
  );
  const colourField = (value: string, fallback: string, onChange: (colour: string) => void) => (
    <div className={LABEL}>Card colour
      <div className="flex items-center gap-3">
        <input type="color" aria-label="Card colour" value={value || fallback} onChange={(e) => onChange(e.target.value.toUpperCase())} />
        {value ? <button type="button" className="text-xs text-muted underline" onClick={() => onChange('')}>Use app colour</button> : <span className="text-xs text-muted">App colour</span>}
      </div>
    </div>
  );
  const scale = 1; // the preview draws app dp as CSS px, on a 360 px wide phone

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 pb-10 lg:flex-row lg:items-start">
      <div className="flex flex-1 flex-col gap-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">Welcome block</h1>
          <p className="mt-1 text-sm text-muted">What sits under the category tabs on Home.</p>
        </div>
        <label className={LABEL}>Show under the categories
          <select className={FIELD} value={style} onChange={(e) => { setStyle(e.target.value as WelcomeStyle); setMessage(''); }}>
            <option value="default">Welcome gifts, then the festive panel</option>
            <option value="campaigns">Sliding campaign cards</option>
            <option value="grid">Deal grid (one tall card and four small)</option>
            <option value="none">Nothing</option>
          </select>
        </label>
        {style === 'default' && <>
        <h2 className="text-sm font-semibold text-ink">Festive panel</h2>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={panel.enabled} onChange={(e) => patch({ enabled: e.target.checked })} /> Show on Home
        </label>
        <label className={LABEL}>When
          <select className={FIELD} value={panel.showWhen} onChange={(e) => patch({ showWhen: e.target.value as FestivePanel['showWhen'] })}>
            <option value="after-welcome">After the customer has no welcome gifts left</option>
            <option value="always">Always, in place of the welcome gifts</option>
          </select>
        </label>

        <h2 className="text-sm font-semibold text-ink">Picture strip</h2>
        <label className={LABEL}>Card row
          <select className={FIELD} value={panel.cardSource} onChange={(e) => patch({ cardSource: e.target.value as FestivePanel['cardSource'] })}>
            <option value="categories">Shop categories (same cards as Spotlight cards)</option>
            <option value="custom">My own small cards, below</option>
          </select>
        </label>
        <label className={LABEL}>Heading (shown when there is no picture)
          <input className={FIELD} maxLength={FESTIVE_TITLE_MAX} value={panel.title} onChange={(e) => patch({ title: e.target.value })} />
        </label>
        <Picture label="Strip picture (wide, about 1080 × 192)" value={panel.bannerUrl} onChange={(bannerUrl) => patch({ bannerUrl })} onError={setMessage} />
        <div className="grid gap-3 sm:grid-cols-2">{size('bannerHeight', 'Strip height')}{size('cardHeight', 'Small card height')}</div>

        <h2 className="text-sm font-semibold text-ink">Small cards ({panel.cards.length}/{FESTIVE_MAX_CARDS})</h2>
        {panel.cards.map((card, index) => (
          <div key={index} className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-2">
            <label className={LABEL}>Title
              <input className={FIELD} maxLength={FESTIVE_CARD_TITLE_MAX} value={card.title} onChange={(e) => patchAt(index, { title: e.target.value })} />
            </label>
            {colourField(card.colour, '#2A4A22', (colour) => patchAt(index, { colour }))}
            <Destination item={card} options={options} onChange={(next) => patchAt(index, next)} />
            <Picture label="Card picture" value={card.imageUrl} onChange={(imageUrl) => patchAt(index, { imageUrl })} onError={setMessage} />
            {rowButtons(index)}
          </div>
        ))}
        {panel.cards.length < FESTIVE_MAX_CARDS && <button type="button" className="self-start rounded-lg border border-border px-3 py-2 text-sm" onClick={() => patch({ cards: [...panel.cards, newCard()] })}>Add card</button>}

        </>}
        {style === 'campaigns' && <CampaignCardsEditor value={campaigns} options={options} onChange={(next) => { setCampaigns(next); setMessage(''); }} onError={setMessage} />}
        {style === 'grid' && <DealGridEditor value={grid} options={options} onChange={(next) => { setGrid(next); setMessage(''); }} onError={setMessage} />}

        {message ? <p role="status" className="text-sm text-ink">{message}</p> : null}
        <button type="button" disabled={busy} onClick={() => void save()} className="self-start rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>

      {style === 'default' && <div className="sticky top-4 shrink-0 overflow-hidden rounded-2xl border border-border bg-white pb-3" style={{ width: 360 * scale }} aria-label="Phone preview">
        <div className="rounded-b-[26px] pb-3.5" style={{ background: HEADER }}>
          {panel.bannerUrl
            ? <img src={panel.bannerUrl} alt="" className="w-full object-cover" style={{ height: panel.bannerHeight }} />
            : <div className="flex items-center justify-center px-6 text-[28px] font-extrabold uppercase text-[#FFE14D]" style={{ height: panel.bannerHeight }}>{panel.title}</div>}
          <div className="flex gap-2.5 overflow-x-auto px-3 pt-1.5">
            {panel.cards.map((card, index) => (
              <div key={index} className="relative shrink-0 overflow-hidden rounded-[13px] border border-white/20 p-[7px] text-[11.5px] font-bold leading-[13.5px] text-white"
                style={{ width: Math.round(panel.cardHeight * 1.24), height: panel.cardHeight, background: card.colour || 'rgba(255,255,255,0.1)' }}>
                {card.title}
                {card.imageUrl ? <img src={card.imageUrl} alt="" className="absolute bottom-0.5 right-0.5 h-3/5 w-2/3 object-contain" /> : null}
              </div>
            ))}
          </div>
        </div>
      </div>}
    </div>
  );
}
