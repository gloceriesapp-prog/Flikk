'use client';

// "Bestsellers in your area": the Home section under the Today grid (All tab).
// Set the title, switch it on, add category tabs (name + picture, in order)
// and pick up to 7 products per tab. The app shows a tab only when a store
// delivering to the customer has at least one of its products.

import { useCallback, useEffect, useState } from 'react';
import clsx from 'clsx';
import { ArrowDown, ArrowUp, Plus, Trash2 } from '@/components/icons';
import { ProductPinPicker } from '@/components/home/ProductPinPicker';
import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';
import { AREA_SHELF_MAX_PRODUCTS, type AreaShelf, type AreaShelfTab } from '@/lib/areaShelf';
import type { Product } from '@/lib/types';

async function send(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error ?? 'Could not save.');
  return json;
}

export default function AreaBestsellersPage() {
  const [shelf, setShelf] = useState<AreaShelf | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [title, setTitle] = useState('');
  const [newTab, setNewTab] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [shelfRes, productsRes] = await Promise.all([fetch('/api/area-shelf', { cache: 'no-store' }), fetch('/api/products')]);
    const body = await shelfRes.json();
    if (!shelfRes.ok) { setMessage({ ok: false, text: body?.error ?? 'Could not load.' }); return; }
    setShelf(body as AreaShelf); setTitle((body as AreaShelf).title);
    if (productsRes.ok) setProducts((await productsRes.json() as Product[]).filter((p) => !p.quickTabKey));
  }, []);
  useEffect(() => { Promise.resolve().then(load); }, [load]);

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true); setMessage(null);
    try { await action(); await load(); setMessage({ ok: true, text: done }); }
    catch (error) { setMessage({ ok: false, text: (error as Error).message }); }
    finally { setBusy(false); }
  }
  const swap = (a: AreaShelfTab, b: AreaShelfTab) => run(async () => {
    await send(`/api/area-shelf/tabs/${a.id}`, 'PATCH', { sortOrder: b.sortOrder });
    await send(`/api/area-shelf/tabs/${b.id}`, 'PATCH', { sortOrder: a.sortOrder === b.sortOrder ? a.sortOrder + 1 : a.sortOrder });
  }, 'Order saved.');

  if (!shelf) return <p className="p-4 text-sm text-muted">{message?.text ?? 'Loading…'}</p>;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink">Bestsellers in your area</h1>
          <p className="mt-1 text-sm text-muted">Shown on Home (All) below the Today grid: category tabs, each with up to {AREA_SHELF_MAX_PRODUCTS} products in one row.</p>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-ink">
          <input type="checkbox" checked={shelf.enabled} disabled={busy}
            onChange={(e) => void run(() => send('/api/area-shelf', 'PATCH', { enabled: e.target.checked }), e.target.checked ? 'Section is live on Home.' : 'Section hidden.')} />
          Show on Home
        </label>
      </div>

      {message && <p className={clsx('rounded-2xl px-4 py-3 text-sm font-medium', message.ok ? 'bg-green-50 text-success' : 'bg-red-50 text-danger')}>{message.text}</p>}

      <div className="card flex flex-wrap items-end gap-3 p-4">
        <label className="flex min-w-[240px] flex-1 flex-col gap-1 text-sm text-ink">Section title
          <input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} className="rounded-xl border border-border bg-card px-3 py-2" />
        </label>
        <button type="button" disabled={busy || title.trim() === shelf.title} onClick={() => void run(() => send('/api/area-shelf', 'PATCH', { title }), 'Title saved.')}
          className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Save title</button>
      </div>

      {shelf.tabs.map((tab, index) => (
        <TabEditor key={tab.id} tab={tab} products={products} busy={busy}
          onUp={index > 0 ? () => void swap(tab, shelf.tabs[index - 1]!) : undefined}
          onDown={index < shelf.tabs.length - 1 ? () => void swap(tab, shelf.tabs[index + 1]!) : undefined}
          run={run} />
      ))}

      <div className="card flex flex-wrap items-end gap-3 p-4">
        <label className="flex min-w-[240px] flex-1 flex-col gap-1 text-sm text-ink">New tab
          <input value={newTab} maxLength={40} placeholder="e.g. Top Picks, Biscuits and Cakes" onChange={(e) => setNewTab(e.target.value)} className="rounded-xl border border-border bg-card px-3 py-2" />
        </label>
        <button type="button" disabled={busy || !newTab.trim()} onClick={() => void run(async () => { await send('/api/area-shelf/tabs', 'POST', { name: newTab }); setNewTab(''); }, 'Tab added. Add a picture and products.')}
          className="flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"><Plus size={14} /> Add tab</button>
      </div>
    </div>
  );
}

function TabEditor({ tab, products, busy, onUp, onDown, run }: {
  tab: AreaShelfTab; products: Product[]; busy: boolean; onUp?: () => void; onDown?: () => void;
  run: (action: () => Promise<unknown>, done: string) => Promise<void>;
}) {
  const [name, setName] = useState(tab.name);
  const [picked, setPicked] = useState(tab.productIds);
  const pickedChanged = picked.join() !== tab.productIds.join();
  return (
    <div className={clsx('card flex flex-col gap-4 p-4', !tab.isActive && 'opacity-70')}>
      <div className="flex flex-wrap items-start gap-4">
        <div className="w-24">
          <ProductImageUpload small bucket="home-tab-images" label="Picture" imageUrl={tab.imageUrl ?? undefined}
            onChange={(url) => run(() => send(`/api/area-shelf/tabs/${tab.id}`, 'PATCH', { imageUrl: url }), 'Picture saved.')} />
        </div>
        <div className="flex min-w-[220px] flex-1 flex-col gap-2">
          <label className="flex flex-col gap-1 text-sm text-ink">Tab name
            <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className="rounded-xl border border-border bg-card px-3 py-2" />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || name.trim() === tab.name} onClick={() => void run(() => send(`/api/area-shelf/tabs/${tab.id}`, 'PATCH', { name }), 'Name saved.')}
              className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:bg-accent disabled:opacity-40">Save name</button>
            <label className="flex items-center gap-1.5 text-xs font-medium text-ink">
              <input type="checkbox" checked={tab.isActive} disabled={busy} onChange={(e) => void run(() => send(`/api/area-shelf/tabs/${tab.id}`, 'PATCH', { isActive: e.target.checked }), e.target.checked ? 'Tab shown.' : 'Tab hidden.')} />
              Shown
            </label>
          </div>
        </div>
        <div className="flex items-center">
          <button type="button" className="icon-btn h-8 w-8" aria-label="Move tab up" disabled={busy || !onUp} onClick={onUp}><ArrowUp size={14} /></button>
          <button type="button" className="icon-btn h-8 w-8" aria-label="Move tab down" disabled={busy || !onDown} onClick={onDown}><ArrowDown size={14} /></button>
          <button type="button" className="icon-btn h-8 w-8 hover:text-danger" aria-label={`Delete ${tab.name}`} disabled={busy}
            onClick={() => { if (window.confirm(`Delete the “${tab.name}” tab and its product picks?`)) void run(() => send(`/api/area-shelf/tabs/${tab.id}`, 'DELETE'), 'Tab deleted.'); }}>
            <Trash2 size={14} />
          </button>
        </div>
      </div>
      <ProductPinPicker productIds={picked} products={products} capacity={AREA_SHELF_MAX_PRODUCTS} limit={AREA_SHELF_MAX_PRODUCTS} onChange={setPicked} />
      <div className="flex justify-end">
        <button type="button" disabled={busy || !pickedChanged} onClick={() => void run(() => send(`/api/area-shelf/tabs/${tab.id}/products`, 'PUT', { productIds: picked }), 'Products saved.')}
          className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Save products ({picked.length}/{AREA_SHELF_MAX_PRODUCTS})</button>
      </div>
    </div>
  );
}
