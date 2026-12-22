'use client';

import { useCallback, useEffect, useState } from 'react';
import { saveFestivalAppearance } from './festivalSettings';
import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';

interface Settings { tab_title: string; tab_header_image_url: string | null; tab_enabled: boolean; [key: string]: unknown }
async function readSettings(signal?: AbortSignal): Promise<Settings> {
  const response = await fetch('/api/festival-greeting', { signal });
  const body = await response.json();
  if (!response.ok || !body || typeof body.tab_title !== 'string') throw new Error('Open Festival settings to finish setting up this shortcut.');
  return body as Settings;
}

// One seasonal destination, edited here as a shortcut. Re-read before saving
// so a logo/text edit cannot overwrite newer banner, colour or greeting edits.
export function FestivalQuickCategorySettings() {
  const [name, setName] = useState('');
  const [logo, setLogo] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await readSettings(signal);
      if (signal?.aborted) return;
      setError(null);
      setName(data.tab_title); setLogo(data.tab_header_image_url ?? ''); setEnabled(data.tab_enabled); setReady(true);
    } catch (err) { if (!signal?.aborted) setError(err instanceof Error ? err.message : 'Could not load festival shortcut.'); }
  }, []);
  useEffect(() => { const controller = new AbortController(); void Promise.resolve().then(() => { if (!controller.signal.aborted) return load(controller.signal); }); return () => controller.abort(); }, [load]);

  async function save() {
    if (!name.trim() || name.trim().length > 30) { setError('Enter a shortcut name of 1–30 characters.'); return; }
    setSaving(true); setError(null); setMessage(null);
    try {
      const latest = await readSettings();
      const response = await fetch('/api/festival-greeting', { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...latest, tab_title: name.trim(), tab_header_image_url: logo || null, tab_enabled: enabled }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? 'Could not save festival shortcut.');
      setName(body.tab_title); setLogo(body.tab_header_image_url ?? ''); setEnabled(body.tab_enabled);
      setMessage('Shortcut saved. It opens the existing festival page immediately after All.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save festival shortcut.'); }
    finally { setSaving(false); }
  }
  return <section className="mt-4 rounded-2xl border border-border p-4" aria-label="Festival Quick category settings">
    <h2 className="text-sm font-semibold text-ink">Festival Quick category</h2>
    <p className="mb-3 mt-1 text-xs text-muted">Edit Christmas or your next festival here. This reuses the festival page, not a duplicate category.</p>
    <fieldset disabled={!ready || saving || uploading} className="flex flex-col gap-3 disabled:opacity-60">
      <label className="flex flex-col gap-1 text-xs font-medium text-ink">Shortcut text
        <input value={name} maxLength={30} onChange={event => setName(event.target.value)} placeholder="Christmas" className="min-w-0 rounded-xl border border-border px-3 py-2 text-sm" />
      </label>
      <div><p className="mb-2 text-xs font-medium text-ink">Shortcut logo</p>
        <ProductImageUpload imageUrl={logo || undefined} bucket="festivals" small onUploadingChange={setUploading} label="Upload Christmas shortcut logo" onChange={async url => {
          setLogo(url); setError(null); setMessage(null);
          try { await saveFestivalAppearance({ tab_header_image_url: url || null }); setMessage('Shortcut logo uploaded and saved.'); }
          catch (err) { setError(err instanceof Error ? err.message : 'Could not save the logo. Retry Save.'); throw err; }
        }} />
        {logo && <button type="button" onClick={() => setLogo('')} className="mt-2 text-xs text-muted underline">Remove logo</button>}
      </div>
      <label className="flex items-center gap-2 text-xs text-ink"><input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} />Show after All</label>
      <button type="button" onClick={() => void save()} className="rounded-xl bg-brand px-3 py-2 text-sm font-semibold text-white">{saving ? 'Saving…' : uploading ? 'Uploading…' : 'Save festival shortcut'}</button>
    </fieldset>
    <a href="/festival-greeting" className="mt-3 inline-block text-xs font-semibold text-brand">Edit header colour, welcome banner &amp; background</a>
    <p className="mt-2 text-xs text-muted">The destination must also be enabled in Festival sections &amp; layout.</p>
    {message && <p role="status" className="mt-2 text-xs text-success">{message}</p>}
    {error && <div role="alert" className="mt-2 text-xs text-danger">{error} <button type="button" className="underline" onClick={() => void load()}>Retry</button></div>}
  </section>;
}
