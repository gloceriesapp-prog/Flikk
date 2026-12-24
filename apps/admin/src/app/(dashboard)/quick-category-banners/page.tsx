'use client';

import { useEffect, useRef, useState } from 'react';
import { CategoryNavigation } from '@/features/quick-categories/CategoryNavigation';
import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';
import { fetchHomeTabs } from '@/lib/supabase/homeTabs';
import type { AppContent } from '@/lib/appContentValidation';
import { saveAppContentCopyChanges } from '@/lib/saveAppContentCopy';
import { quickCategoryBannerKey, quickCategoryBannerImage, quickCategoryBannerPlaceholder, type QuickCategoryBannerTab } from '../../../../../../packages/home-content/quickCategoryBanners.js';

const BUILTINS: QuickCategoryBannerTab[] = [
  { id: 'grocery', name: 'Grocery', contentKey: 'grocery' },
  { id: 'fresh', name: 'Fresh', contentKey: 'fresh' },
  { id: 'udupi', name: 'Udupi', contentKey: 'regional' },
  { id: 'meat', name: 'Non Veg', contentKey: 'meat' },
  { id: 'dairy', name: 'Dairy' },
  { id: 'sweets', name: 'Sweets' },
  { id: 'festivals', name: 'Christmas / Festival', contentKey: 'festivals' },
];
async function read<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { cache: 'no-store', signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Could not load banner settings.');
  return data;
}
export default function QuickCategoryBannersPage() {
  const [data, setData] = useState<{ tabs: QuickCategoryBannerTab[]; copy: Record<string, string> }>();
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [busyKey, setBusyKey] = useState<string>();
  const lock = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([read<AppContent>('/api/app-content', controller.signal), fetchHomeTabs(), read<{ key: string; title: string }[]>('/api/home-content', controller.signal)])
      .then(([content, tabs, managed]) => {
        if (controller.signal.aborted) return;
        const byKey = new Map<string, QuickCategoryBannerTab>();
        for (const tab of [...tabs.map(tab => ({ ...tab, contentKey: managed.find(row => row.title === tab.name)?.key })), ...BUILTINS]) {
          const key = quickCategoryBannerKey(tab);
          if (key && !byKey.has(key)) byKey.set(key, tab);
        }
        setData({ tabs: [...byKey.values()], copy: content.copy });
        setError('');
      }).catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [reload]);

  async function save(tab: QuickCategoryBannerTab, image: string) {
    const key = quickCategoryBannerKey(tab);
    if (!key || lock.current) throw new Error('Another banner is saving. Please try again.');
    if (image && (!/^https:\/\/\S+$/.test(image) || image.length > 500)) throw new Error('Use an HTTPS image URL, up to 500 characters.');
    lock.current = true;
    setBusyKey(key);
    try {
      // Read the latest singleton and use its revision fence. Change only this
      // banner key; preserve legal copy, other banners and all tab layouts.
      await saveAppContentCopyChanges({ [key]: image });
      setData(current => current ? { ...current, copy: { ...current.copy, [key]: image } } : current);
    } finally { lock.current = false; setBusyKey(undefined); }
  }
  return <div className="flex flex-col gap-5">
    <CategoryNavigation active="banners" />
    <div><h1 className="page-title">Quick-category header banners</h1>
      <p className="mt-2 text-sm text-muted">Full-width artwork below the quick-category row, before the tab’s sections. All has no banner here. Any image size is supported: the app fits the device width and calculates the height from the original image. Landscape artwork is recommended; include any text in the image.</p>
      <p className="mt-1 text-xs text-muted">Sweets, Udupi and festival banners retain their existing shapes and decorations. Their existing header uploads stay in use until replaced here. Example images are temporary placeholders.</p>
    </div>
    {error && <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-danger">{error} <button onClick={() => setReload(value => value + 1)} className="underline">Retry</button></div>}
    {!data && !error && <p role="status" className="text-sm text-muted">Loading categories…</p>}
    <div className="grid items-start gap-4 lg:grid-cols-2">
      {data?.tabs.map(tab => <BannerEditor key={quickCategoryBannerKey(tab)} tab={tab} savedImage={quickCategoryBannerImage(data.copy, tab) ?? ''} disabled={!!busyKey} onSave={image => save(tab, image)} />)}
    </div>
  </div>;
}
function BannerEditor({ tab, savedImage, disabled, onSave }: { tab: QuickCategoryBannerTab; savedImage: string; disabled: boolean; onSave: (image: string) => Promise<void> }) {
  const [image, setImage] = useState(savedImage);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const saving = useRef(false);
  return <form className="card min-w-0 p-4" onSubmit={async event => {
    event.preventDefault();
    if (disabled || uploading || saving.current) return;
    saving.current = true; setError(''); setMessage('');
    try { await onSave(image.trim()); setImage(image.trim()); setMessage(image.trim() ? 'Banner saved.' : 'Existing header or placeholder restored.'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not save banner.'); }
    finally { saving.current = false; }
  }}>
    <h2 className="text-base font-semibold text-ink">{tab.name}</h2>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={image || `/quick-category-placeholders/${quickCategoryBannerPlaceholder(tab)}.webp`} alt={`${tab.name} banner preview`} className="my-3 h-auto w-full max-w-full rounded-2xl border border-border bg-accent object-contain" />
    <fieldset disabled={disabled} className="space-y-3 disabled:opacity-60">
      <ProductImageUpload imageUrl={image || undefined} bucket="home-tab-banner-images" label={`Upload ${tab.name} header banner`} onChange={url => { setImage(url); setMessage(''); }} onUploadingChange={setUploading} />
      <label className="flex flex-col gap-1 text-xs font-medium text-muted">Banner image URL
        <input type="url" maxLength={500} value={image} onChange={event => { setImage(event.target.value); setMessage(''); }} placeholder="https://images.gloceries.com/…" className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-ink" />
      </label>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={uploading || image.trim() === savedImage} className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Save banner</button>
        <button type="button" disabled={uploading} onClick={() => { setImage(''); setMessage(''); }} className="text-xs text-muted underline">Restore existing / placeholder</button>
      </div>
    </fieldset>
    {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
    {message && <p role="status" className="mt-3 text-sm text-success">{message}</p>}
  </form>;
}
