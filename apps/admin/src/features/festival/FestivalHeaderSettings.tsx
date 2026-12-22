'use client';

import { useEffect, useState } from 'react';
import { saveFestivalAppearance } from './festivalSettings';
import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';

// Header appearance is saved separately from section publication, using the
// existing festival settings. Only these three fields change; logo/name,
// visibility and sections retain their current values.
export function FestivalHeaderSettings({ onNameLoaded }: { onNameLoaded?: (name: string) => void }) {
  const [name, setName] = useState('Christmas');
  const [header, setHeader] = useState('#76090F');
  const [background, setBackground] = useState('#F3F8F2');
  const [image, setImage] = useState('');
  const [logo, setLogo] = useState('');
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/festival-greeting', { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error('Could not load Christmas header settings.');
      const row = await response.json();
      if (!row) throw new Error('Configure the festival settings first.');
      if (controller.signal.aborted) return;
      setName(row.tab_title); onNameLoaded?.(row.tab_title);
      setHeader(row.tab_header_color); setBackground(row.tab_background_color); setImage(row.tab_banner_image_url ?? ''); setLogo(row.tab_header_image_url ?? ''); setReady(true);
    }).catch(err => { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Could not load header settings.'); });
    return () => controller.abort();
  }, [onNameLoaded]);
  async function save() {
    if (!name.trim() || name.trim().length > 30) { setError('Enter a shortcut name of 1–30 characters.'); return; }
    if (!/^#[0-9a-f]{6}$/i.test(header) || !/^#[0-9a-f]{6}$/i.test(background)) { setError('Use a six-digit colour, such as #76090F.'); return; }
    setSaving(true); setError(''); setMessage('');
    try {
      const row = await saveFestivalAppearance({ tab_header_color: header.toUpperCase(), tab_background_color: background.toUpperCase(), tab_banner_image_url: image || null, tab_header_image_url: logo || null, tab_title: name.trim() });
      setHeader(row.tab_header_color); setBackground(row.tab_background_color); setImage(row.tab_banner_image_url ?? '');
      setName(row.tab_title); onNameLoaded?.(row.tab_title); setLogo(row.tab_header_image_url ?? '');
      setMessage('Christmas header and logo saved. Publish below when your section changes are ready.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save header settings.'); }
    finally { setSaving(false); }
  }
  async function uploadImage(kind: 'logo' | 'welcome', url: string) {
    if (kind === 'logo') setLogo(url); else setImage(url);
    setError(''); setMessage('');
    try {
      await saveFestivalAppearance(kind === 'logo' ? { tab_header_image_url: url || null } : { tab_banner_image_url: url || null });
      setMessage(`${kind === 'logo' ? 'Shortcut logo' : 'Welcome image'} uploaded and saved.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload saved locally. Retry Save header.');
      throw err;
    }
  }
  const field = 'w-full rounded-xl border border-border px-3 py-2 text-sm text-ink';
  return <section className="rounded-2xl border border-border bg-white p-5" aria-label="Christmas page header settings">
    <h2 className="text-base font-semibold text-ink">{name} page header &amp; welcome banner</h2>
    <p className="mb-4 mt-1 text-sm text-muted">The same Christmas page as the shortcut after All. Add your welcome artwork here, then build its sections below.</p>
    <fieldset disabled={!ready || saving || uploading} className="grid gap-4 disabled:opacity-50 sm:grid-cols-2">
      <label className="flex flex-col gap-2 text-xs font-medium text-ink">Quick category text
        <input aria-label="Christmas shortcut text" value={name} maxLength={30} onChange={event => setName(event.target.value)} className={field} />
      </label>
      <div><p className="mb-2 text-xs font-medium text-ink">Quick category logo</p>
        <ProductImageUpload label="Upload Christmas shortcut logo" imageUrl={logo || undefined} bucket="festivals" small onUploadingChange={setUploading} onChange={url => uploadImage('logo', url)} />
        {logo && <button type="button" onClick={() => setLogo('')} className="mt-2 text-xs text-muted underline">Remove logo</button>}
      </div>
      <label className="flex flex-col gap-2 text-xs font-medium text-ink">Header background
        <div className="flex gap-2"><input aria-label="Header colour picker" type="color" value={/^#[0-9a-f]{6}$/i.test(header) ? header : '#76090F'} onChange={event => setHeader(event.target.value)} /><input aria-label="Header background hex" className={field} value={header} maxLength={7} onChange={event => setHeader(event.target.value)} /></div>
      </label>
      <label className="flex flex-col gap-2 text-xs font-medium text-ink">Welcome background
        <div className="flex gap-2"><input aria-label="Welcome colour picker" type="color" value={/^#[0-9a-f]{6}$/i.test(background) ? background : '#F3F8F2'} onChange={event => setBackground(event.target.value)} /><input aria-label="Welcome background hex" className={field} value={background} maxLength={7} onChange={event => setBackground(event.target.value)} /></div>
      </label>
      <div className="sm:col-span-2"><p className="mb-2 text-xs font-medium text-ink">Full-width welcome image</p>
        <ProductImageUpload label="Upload Christmas welcome image" imageUrl={image || undefined} bucket="festivals" onUploadingChange={setUploading} onChange={url => uploadImage('welcome', url)} />
        <input aria-label="Welcome image URL" placeholder="https://images.gloceries.com/…" value={image} onChange={event => setImage(event.target.value)} className={`${field} mt-3`} />
        {image && <button type="button" onClick={() => setImage('')} className="mt-2 text-xs text-muted underline">Remove welcome image</button>}
        <p className="mt-2 text-xs text-muted">Appears below the header at full device width. Blank hides it without leaving empty space.</p>
      </div>
      <button type="button" onClick={() => void save()} className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white sm:col-span-2">{saving ? 'Saving header…' : uploading ? 'Uploading…' : `Save ${name} header`}</button>
    </fieldset>
    {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
    {message && <p role="status" className="mt-3 text-sm text-success">{message}</p>}
  </section>;
}
