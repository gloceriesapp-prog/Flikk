'use client';

// Website home — the founder decides what the website's home page shows and in
// what order, separately for laptops and phones. Backed by
// app_content.web_home via app/api/web-home; the website picks a save up in
// about a minute.

import { useCallback, useEffect, useState } from 'react';
import clsx from 'clsx';
import { Plus } from '@/components/icons';
import { confirmAction, toast } from '@/components/ui/Toast';
import { SectionCard } from '@/components/website-home/SectionCard';
import { SECTION_INFO, moveSection, newSection } from '@/components/website-home/sections';
import {
  MAX_WEB_BLOCKS, WEB_BLOCK_TYPES,
  type WebBlock, type WebBlockType, type WebDevice, type WebHome,
} from '../../../../../../packages/home-content/webHome.js';

const DEVICES: { key: WebDevice; label: string }[] = [
  { key: 'desktop', label: 'Laptop website' },
  { key: 'mobile', label: 'Phone website' },
];

export default function WebsiteHomePage() {
  const [layout, setLayout] = useState<WebHome | null>(null);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [device, setDevice] = useState<WebDevice>('desktop');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch('/api/web-home', { cache: 'no-store' });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Could not load.');
      setLayout(body.layout);
      setCategories(body.categories);
      setDirty(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load.');
    }
  }, []);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  function change(patch: Partial<WebHome>) {
    setLayout((current) => (current ? { ...current, ...patch } : current));
    setDirty(true);
  }
  const blocks = layout?.[device] ?? [];
  const setBlocks = (next: WebBlock[]) => change({ [device]: next });

  async function save() {
    setSaving(true); setError(null);
    try {
      const res = await fetch('/api/web-home', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(layout) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Could not save.');
      setLayout(body.layout);
      setDirty(false);
      toast.success('Website updated', 'Shoppers see it within about a minute.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  }

  async function copyOtherDevice() {
    const other = device === 'desktop' ? 'mobile' : 'desktop';
    if (!layout || !(await confirmAction('Replace this list with a copy of the other screen’s list?'))) return;
    setBlocks(layout[other].map((block) => ({ ...block })));
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink">Website home</h1>
          <p className="text-sm text-muted">Choose what shows on gloceries.com and in what order. Number 1 is at the top.</p>
        </div>
        <button type="button" disabled={!dirty || saving} onClick={() => void save()} className="rounded-[10px] bg-brand px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-strong disabled:opacity-40">
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </header>

      {error && (
        <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}{' '}
          {!layout && <button type="button" className="font-semibold underline" onClick={() => void load()}>Retry</button>}
        </p>
      )}
      {!layout && !error && <p className="text-sm text-muted">Loading…</p>}

      {layout && (
        <>
          <div className="flex flex-wrap items-center gap-6 rounded-3xl border border-border bg-card p-4">
            <label className="flex items-center gap-3 text-sm font-medium text-ink">
              Category background
              <input type="color" value={layout.categoryBg} onChange={(e) => change({ categoryBg: e.target.value.toUpperCase() })} className="h-9 w-16 rounded-lg border border-border bg-canvas" />
              <span className="text-xs text-muted">{layout.categoryBg}</span>
            </label>
            <label className="flex items-center gap-2 text-sm font-medium text-ink">
              <input type="checkbox" checked={layout.mobileAppStrip} onChange={(e) => change({ mobileAppStrip: e.target.checked })} className="h-4 w-4 rounded border-border" />
              Show the “Get app” strip at the top on phones
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Screen">
            {DEVICES.map(({ key, label }) => (
              <button key={key} type="button" role="tab" aria-selected={device === key} onClick={() => setDevice(key)}
                className={clsx('rounded-xl border px-4 py-2 text-sm font-medium', device === key ? 'border-ink bg-ink text-white' : 'border-border text-ink hover:bg-accent')}>
                {label}
              </button>
            ))}
            <button type="button" onClick={() => void copyOtherDevice()} className="ml-auto rounded-xl border border-border px-3 py-2 text-sm font-medium text-ink hover:bg-accent">
              Copy from {device === 'desktop' ? 'phone' : 'laptop'}
            </button>
          </div>

          <ul className="space-y-3">
            {blocks.map((block, index) => (
              <SectionCard key={`${device}-${block.id}`} block={block} position={index} total={blocks.length} categories={categories}
                onChange={(patch) => setBlocks(blocks.map((item, i) => (i === index ? { ...item, ...patch } : item)))}
                onMove={(step) => setBlocks(moveSection(blocks, index, step))}
                onRemove={() => setBlocks(blocks.filter((_, i) => i !== index))} />
            ))}
            {!blocks.length && <li className="rounded-3xl border border-dashed border-border p-6 text-center text-sm text-muted">No sections. Add one below.</li>}
          </ul>

          <div className="rounded-3xl border border-border bg-card p-4">
            <h2 className="mb-3 text-sm font-semibold text-ink">Add a section</h2>
            <div className="flex flex-wrap gap-2">
              {WEB_BLOCK_TYPES.map((type: WebBlockType) => (
                <button key={type} type="button" disabled={blocks.length >= MAX_WEB_BLOCKS} onClick={() => setBlocks([...blocks, newSection(type)])}
                  className="flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm font-medium text-ink hover:bg-accent disabled:opacity-40">
                  <Plus size={16} /> {SECTION_INFO[type].label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
