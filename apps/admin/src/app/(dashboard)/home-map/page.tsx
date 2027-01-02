'use client';

// What's on Home: every block and card row of the customer Home "All" tab in the
// order the phone draws it (packages/home-content/homeBlocks.js, shared with the
// app). A switch saves at once; moves are saved together with Save order.

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { ArrowDown, ArrowUp } from '@/components/icons';
import { LiveSwitch } from '@/features/quick-categories/LiveSwitch';
import { confirmAction, toast } from '@/components/ui/Toast';
import { sectionStatus, STATUS_CLASS, type SectionStatus } from '@/lib/homeSectionStatus';
import type { Product } from '@/lib/types';
import { FIXED_HOME_BLOCKS, RENDERED_SECTION_KEYS, SHOP_ROW_ID, WAVE_BLOCK_KEY, homeListKeys } from '../../../../../../packages/home-content/homeBlocks.js';
import { RECOMMENDED_SECTION_KEY } from '../../../../../../packages/home-content/recommendedSection.js';
import { cardRowBlockId, type PageLayout } from '../../../../../../packages/home-content/pageLayout.js';
import { STORY_ROW_ID, type SlidingRow } from '../../../../../../packages/home-content/slidingBanners.js';

interface Row {
  key: string;
  title: string | null;
  enabled: boolean;
  sort_index: number;
  starts_at: string | null;
  ends_at: string | null;
  is_custom: boolean;
  pinned_only: boolean;
  source_category_id?: string | null;
  product_ids: string[];
}
interface Wave { enabled: boolean; imageUrl: string; width: number; height: number; placement: string }
interface Loaded {
  rows: Row[]; wave: Wave; waveRevision: string | null; inStock?: Set<string>; brandCards: number | null;
  cardRows: SlidingRow[]; layout: PageLayout; layoutRevision: string | null;
}

interface Info { name: string; edit?: string; note?: string }
const INFO: Record<string, Info> = {
  'welcome-gifts': { name: 'Welcome gifts / welcome block', edit: '/festive-panel', note: 'Gifts while a customer has some left, then your welcome block.' },
  'category-cards': { name: 'Spotlight cards', edit: '/spotlight-cards', note: 'Moves into your welcome block when that block shows shop categories.' },
  [RECOMMENDED_SECTION_KEY]: { name: 'Popular / Arrivals', edit: '/home-sections', note: 'Your recommended products and the newest ones.' },
  'namma-brands': { name: 'Namma Brands', edit: '/namma-brands' },
  'category-sections': { name: 'Category sections', edit: '/home-content' },
  'deals-showcase': { name: 'Today’s best deals', edit: '/deal-zone', note: 'Shows only while some products have a discount.' },
  'buy-again': { name: 'Buy again', note: 'Only for signed-in customers who have ordered before.' },
  'welcome-banner': { name: 'Welcome banner', edit: '/app-content' },
  [WAVE_BLOCK_KEY]: { name: 'Wave banner', edit: '/wave-banner' },
  'new-for-you': { name: 'New for you' },
  'everyday-dairy': { name: 'Our Local Favourites' },
  'festival-picks': { name: 'Festival products', edit: '/festival-section' },
  seasonal: { name: 'Seasonal', edit: '/seasonal-section' },
  'nearby-stores': { name: 'Nearby stores' },
  preorders: { name: 'Pre-orders' },
  trending: { name: 'Trending' },
  'most-bought': { name: 'Most bought' },
  'deals-for-you': { name: 'Deals for you' },
  'top-rated-stores': { name: 'Top rated stores' },
  'deals-section': { name: 'Deals section' },
  'todays-best-deals': { name: 'Best deals row' },
  'price-drops': { name: 'Price drops' },
  'everyday-essentials': { name: 'Daily essentials' },
  'new-on-gloceries': { name: 'New shops' },
  'brand-footer': { name: 'Brand footer' },
  [cardRowBlockId(STORY_ROW_ID)]: { name: 'Framed category cards', edit: '/category-cards', note: 'Built in: your shop categories, until you save your own framed cards.' },
  [cardRowBlockId(SHOP_ROW_ID)]: { name: 'Sliding category banners', edit: '/sliding-banners', note: 'Built in: your shop categories, until you save your own card rows.' },
};

const CARD_ROW = cardRowBlockId('');

interface Block { key: string; name: string; status: SectionStatus; on: boolean; edit: string | null; note?: string; locked?: string }

// The same order and the same "is it drawn" rule the app uses.
function homeBlocks({ rows, wave, inStock, brandCards, cardRows, layout }: Loaded, order: string[]): Block[] {
  const byKey = new Map(rows.map((row) => [row.key, row]));
  const drawn = [...rows].sort((a, b) => a.sort_index - b.sort_index)
    .filter((row) => FIXED_HOME_BLOCKS.includes(row.key) || RENDERED_SECTION_KEYS.includes(row.key) || row.is_custom || row.source_category_id);
  // The wave banner is always listed, so it can be switched back on.
  const keys = homeListKeys({ sectionKeys: drawn.map((row) => row.key), wavePlacement: wave.placement, rows: cardRows, order });
  return keys.map((key): Block => {
    if (key.startsWith(CARD_ROW)) {
      const own = cardRows.find((row) => cardRowBlockId(row.id) === key);
      const on = !layout.hidden.includes(key);
      const info = INFO[key] ?? { name: `Card row: ${own?.cards[0]?.title || 'untitled'}`, edit: own?.layout === 'tall' ? '/category-cards' : '/sliding-banners' };
      return { key, name: info.name, edit: info.edit ?? null, note: info.note, on, status: on ? { label: 'Live', tone: 'live' } : { label: 'Hidden', tone: 'off' } };
    }
    const info = INFO[key];
    const row = byKey.get(key);
    const fixed = FIXED_HOME_BLOCKS.includes(key);
    const name = (!fixed && row?.title) || info?.name || row?.title || key;
    const edit = info ? info.edit ?? (fixed ? null : '/home-sections') : '/home-sections';
    if (key === WAVE_BLOCK_KEY) {
      return { key, name, edit, on: wave.enabled, status: wave.enabled ? { label: 'Live', tone: 'live' } : { label: 'Hidden', tone: 'off' },
        ...(wave.imageUrl ? {} : { locked: 'Upload a picture on the Wave page before showing it.' }) };
    }
    const on = row?.enabled ?? true;
    // A fixed block draws its own content, so only the switch matters there.
    let status: SectionStatus = !on ? { label: 'Hidden', tone: 'off' }
      : !row || fixed ? { label: 'Live', tone: 'live' } : sectionStatus(row, inStock);
    if (key === 'namma-brands' && on && brandCards === 0) status = { label: 'Not showing', tone: 'warn', hint: 'No brand cards yet.' };
    return { key, name, edit, on, status, note: info?.note };
  });
}

// Numbers count only what customers see, so they match the phone.
function numbered(blocks: Block[]): [Block, number | null][] {
  let position = 0;
  return blocks.map((block) => [block, block.status.tone === 'live' ? ++position : null]);
}

async function read<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: 'no-store' });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? 'Could not load Home.');
  return body as T;
}

async function load(): Promise<Loaded> {
  const [rows, wave, products, brands, cards, page] = await Promise.all([
    read<Row[]>('/api/home-sections'),
    read<{ banner: Wave; updatedAt: string | null }>('/api/wave-banner'),
    // Status hints only: the page still works if either of these fails.
    read<Product[]>('/api/products').catch(() => null),
    read<{ cards: unknown[] }>('/api/namma-brands').catch(() => null),
    read<{ rows: SlidingRow[] }>('/api/sliding-banners'),
    read<{ layout: PageLayout; updatedAt: string | null }>('/api/page-layout?screen=all'),
  ]);
  return {
    rows, wave: wave.banner, waveRevision: wave.updatedAt,
    inStock: products ? new Set(products.filter((p) => p.stockStatus !== 'out_of_stock' && (p.approvalStatus ?? 'approved') === 'approved').map((p) => p.id)) : undefined,
    brandCards: brands?.cards?.length ?? null,
    cardRows: cards.rows, layout: page.layout, layoutRevision: page.updatedAt,
  };
}

export default function HomeMapPage() {
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // Moves not saved yet; null while the list shows the saved order.
  const [draft, setDraft] = useState<string[] | null>(null);

  const refresh = useCallback(() => load().then(
    (next) => { setData(next); setError(null); },
    (err: unknown) => setError(err instanceof Error ? err.message : 'Could not load Home.'),
  ), []);
  useEffect(() => { void refresh(); }, [refresh]);

  async function write(url: string, method: string, body: unknown, headers: Record<string, string> = {}) {
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
    if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? 'Could not save.');
  }

  const saveLayout = (layout: PageLayout) => write('/api/page-layout', 'PUT', { screen: 'all', layout, updatedAt: data?.layoutRevision });

  async function saveOrder(order: string[]) {
    if (!data || busy) return;
    const ok = await confirmAction({
      title: order.length ? 'Save this order?' : 'Go back to the normal order?',
      message: 'This changes the Home screen customers see now.',
      confirmLabel: order.length ? 'Save order' : 'Reset order',
    });
    if (!ok) return;
    setBusy('order');
    try {
      await saveLayout({ order, hidden: data.layout.hidden });
      setDraft(null);
      toast.success('Order saved.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      await refresh();
      setBusy(null);
    }
  }

  async function toggle(block: Block) {
    if (!data || busy) return;
    const next = !block.on;
    const ok = await confirmAction({
      title: `${next ? 'Show' : 'Hide'} ${block.name}?`,
      message: 'This changes the Home screen customers see now.',
      confirmLabel: next ? 'Show in app' : 'Hide from app',
    });
    if (!ok) return;
    setBusy(block.key);
    try {
      if (block.key === WAVE_BLOCK_KEY) {
        await write('/api/wave-banner', 'PUT', { ...data.wave, enabled: next }, { 'X-Content-Revision': data.waveRevision ?? 'new' });
      } else if (block.key.startsWith(CARD_ROW)) {
        const hidden = data.layout.hidden.filter((key) => key !== block.key);
        await saveLayout({ order: data.layout.order, hidden: next ? hidden : [...hidden, block.key] });
      } else {
        await write('/api/home-sections', 'PATCH', { key: block.key, enabled: next });
      }
      toast.success(`${block.name} is ${next ? 'live' : 'hidden'}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      await refresh();
      setBusy(null);
    }
  }

  const blocks = data ? homeBlocks(data, draft ?? data.layout.order) : [];
  // The brand footer always closes Home.
  const movable = blocks.filter((block) => block.key !== 'brand-footer').length;

  function move(index: number, dir: -1 | 1) {
    const order = blocks.map((block) => block.key);
    [order[index], order[index + dir]] = [order[index + dir], order[index]];
    setDraft(order);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <p className="text-sm text-muted">
        The customer app’s Home, from top to bottom. A switch saves immediately. Use the arrows to move blocks, then Save order.
      </p>
      <div className="sticky top-0 z-10 flex flex-wrap justify-end gap-2 empty:hidden">
        {draft ? (
          <>
            <button type="button" className="btn btn-secondary" disabled={!!busy} onClick={() => setDraft(null)}>Discard moves</button>
            <button type="button" className="btn btn-primary" disabled={!!busy} onClick={() => void saveOrder(draft)}>Save order</button>
          </>
        ) : !!data?.layout.order.length && (
          <button type="button" className="btn btn-secondary" disabled={!!busy} onClick={() => void saveOrder([])}>Reset order</button>
        )}
      </div>
      {error && <p role="alert" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">{error}</p>}
      {!data ? (!error && <p className="text-sm text-muted">Loading…</p>) : (
        <ol className="space-y-2">
          {numbered(blocks).map(([block, position], index) => (
            <li key={block.key} data-block={block.key} className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3">
              <div className="flex shrink-0 flex-col">
                <button type="button" aria-label={`Move ${block.name} up`} className="icon-btn h-6 w-6" disabled={!!busy || index === 0 || index >= movable} onClick={() => move(index, -1)}><ArrowUp size={13} /></button>
                <button type="button" aria-label={`Move ${block.name} down`} className="icon-btn h-6 w-6" disabled={!!busy || index >= movable - 1} onClick={() => move(index, 1)}><ArrowDown size={13} /></button>
              </div>
              <span className="w-6 shrink-0 text-right text-sm tabular-nums text-muted">{position ?? '–'}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{block.name}</p>
                {(block.locked || block.status.hint || block.note) && (
                  <p className="text-xs text-muted">{block.locked ?? (block.status.tone === 'warn' ? block.status.hint : block.note ?? block.status.hint)}</p>
                )}
              </div>
              <span className={clsx('shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold', STATUS_CLASS[block.status.tone])}>{block.status.label}</span>
              <LiveSwitch name={block.name} live={block.on} disabled={!!busy || !!draft || (!!block.locked && !block.on)} onToggle={() => void toggle(block)} />
              {block.edit
                ? <Link href={block.edit} className="w-10 shrink-0 text-right text-sm font-semibold text-ink underline">Edit</Link>
                : <span className="w-10 shrink-0" />}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
