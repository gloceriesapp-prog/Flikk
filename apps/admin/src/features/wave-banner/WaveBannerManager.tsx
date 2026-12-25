'use client';

import { useEffect, useState } from 'react';
import { SPOTLIGHT_TARGET_TYPES, type SpotlightTargetType } from '../../../../../packages/home-content/spotlightCards.js';
import {
  WAVE_BUTTON_MAX, WAVE_PLACEMENTS, WAVE_SUBTITLE_MAX, WAVE_TITLE_MAX, type WaveBanner,
} from '../../../../../packages/home-content/waveBanner.js';
import { fetchSpotlightCardsAdmin, uploadSpotlightImage } from '../spotlight-cards/api';
import type { SpotlightCardsAdminResponse } from '../spotlight-cards/types';

const TARGET_LABEL: Record<SpotlightTargetType, string> = {
  category: 'A category', subcategory: 'A subcategory', home_tab: 'A quick category tab',
  home_section: "A section's picked products", deal_zone: 'Deal Zone', search: 'Search', store_tab: 'Stores tab',
};
const FIELD = 'rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-ink';
const LABEL = 'flex flex-col gap-1.5 text-xs font-medium text-ink';

export function WaveBannerManager() {
  const [banner, setBanner] = useState<WaveBanner | null>(null);
  const [options, setOptions] = useState<SpotlightCardsAdminResponse | null>(null);
  const [revision, setRevision] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);

  useEffect(() => {
    Promise.all([fetch('/api/wave-banner', { cache: 'no-store' }).then(async (res) => {
      if (!res.ok) throw new Error('Could not load the banner.');
      return (await res.json()) as { banner: WaveBanner & { configured: boolean }; updatedAt: string | null };
    }), fetchSpotlightCardsAdmin()])
      .then(([saved, lists]) => {
        setBanner(saved.banner.configured ? saved.banner : { ...saved.banner, enabled: true });
        setRevision(saved.updatedAt);
        setOptions(lists);
      })
      .catch((err: unknown) => setMessage({ text: err instanceof Error ? err.message : 'Could not load.', bad: true }));
  }, []);

  if (!banner || !options) return <p className="p-6 text-sm text-muted">{message?.text ?? 'Loading…'}</p>;

  const patch = (next: Partial<WaveBanner>) => { setBanner({ ...banner, ...next }); setMessage(null); };
  const choices: { id: string; label: string; parent?: string }[] =
    banner.targetType === 'category' ? options.categories.map((c) => ({ id: c.id, label: c.name }))
      : banner.targetType === 'subcategory' ? options.subcategories.map((s) => ({ id: s.id, label: s.label, parent: s.categoryId }))
        : banner.targetType === 'home_tab' ? options.tabs.map((t) => ({ id: t.id, label: t.name }))
          : banner.targetType === 'home_section' ? options.sections.map((s) => ({ id: s.key, label: `${s.title} (${s.products} picked)` }))
            : [];
  const needsChoice = ['category', 'subcategory', 'home_tab', 'home_section'].includes(banner.targetType);

  async function save() {
    setBusy(true);
    try {
      const res = await fetch('/api/wave-banner', {
        method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Content-Revision': revision ?? 'new' }, body: JSON.stringify(banner),
      });
      const data = (await res.json().catch(() => ({}))) as { banner?: WaveBanner; updatedAt?: string; error?: string };
      if (!res.ok || !data.banner) throw new Error(data.error ?? 'Could not save.');
      setBanner(data.banner);
      setRevision(data.updatedAt ?? null);
      setMessage({ text: 'Saved. The customer app updates within a minute.' });
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : 'Could not save.', bad: true });
    } finally {
      setBusy(false);
    }
  }

  async function upload(file: File) {
    setBusy(true);
    try {
      patch({ imageUrl: await uploadSpotlightImage(file) });
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : 'Upload failed.', bad: true });
    } finally {
      setBusy(false);
    }
  }

  const text = (key: 'title' | 'subtitle' | 'buttonLabel', label: string, max: number) => (
    <label className={LABEL}>{label}
      <input className={FIELD} value={banner[key]} maxLength={max} onChange={(e) => patch({ [key]: e.target.value })} />
    </label>
  );

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 pb-10">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink">Wave banner</h1>
        <p className="mt-1 text-sm text-muted">One full-width banner with wavy edges on the customer Home screen.</p>
      </div>

      <div className="rounded-2xl p-6 text-white" style={{ background: `linear-gradient(110deg, ${banner.bgFrom}, ${banner.bgTo})` }}>
        <p className="text-lg font-bold">{banner.title || 'Title'}</p>
        <p className="text-sm opacity-80">{banner.subtitle}</p>
        {banner.buttonLabel ? <span className="mt-3 inline-block rounded-full bg-[#FFC531] px-4 py-1.5 text-xs font-bold text-[#3A1208]">{banner.buttonLabel} →</span> : null}
      </div>

      <label className="flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={banner.enabled} onChange={(e) => patch({ enabled: e.target.checked })} /> Show on Home
      </label>
      {text('title', 'Title', WAVE_TITLE_MAX)}
      {text('subtitle', 'Text under the title', WAVE_SUBTITLE_MAX)}
      {text('buttonLabel', 'Button text (leave empty for no button)', WAVE_BUTTON_MAX)}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className={LABEL}>Button opens
          <select className={FIELD} value={banner.targetType} onChange={(e) => patch({ targetType: e.target.value as SpotlightTargetType, targetId: '', targetParentId: '' })}>
            {SPOTLIGHT_TARGET_TYPES.map((type) => <option key={type} value={type}>{TARGET_LABEL[type]}</option>)}
          </select>
        </label>
        {needsChoice ? (
          <label className={LABEL}>Choose
            <select className={FIELD} value={banner.targetId} onChange={(e) => patch({ targetId: e.target.value, targetParentId: choices.find((c) => c.id === e.target.value)?.parent ?? '' })}>
              <option value="">Choose…</option>
              {choices.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </label>
        ) : null}
        <label className={LABEL}>Where on Home
          <select className={FIELD} value={banner.placement} onChange={(e) => patch({ placement: e.target.value })}>
            {WAVE_PLACEMENTS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            {options.sections.map((s) => <option key={s.key} value={s.key}>Below section: {s.title}</option>)}
          </select>
        </label>
        <div className="flex items-end gap-3">
          <label className={LABEL}>Left colour<input type="color" value={banner.bgFrom} onChange={(e) => patch({ bgFrom: e.target.value.toUpperCase() })} /></label>
          <label className={LABEL}>Right colour<input type="color" value={banner.bgTo} onChange={(e) => patch({ bgTo: e.target.value.toUpperCase() })} /></label>
        </div>
      </div>

      <label className={LABEL}>Picture (optional; a lamp drawing shows without one)
        <input type="file" accept="image/png,image/webp,image/jpeg" disabled={busy} onChange={(e) => { const file = e.target.files?.[0]; if (file) void upload(file); }} />
      </label>
      {banner.imageUrl ? <button type="button" className="self-start text-xs text-muted underline" onClick={() => patch({ imageUrl: '' })}>Remove picture</button> : null}

      {message ? <p className={`text-sm ${message.bad ? 'text-red-600' : 'text-green-700'}`}>{message.text}</p> : null}
      <button type="button" disabled={busy} onClick={() => void save()} className="self-start rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
        {busy ? 'Working…' : 'Save'}
      </button>
    </div>
  );
}
