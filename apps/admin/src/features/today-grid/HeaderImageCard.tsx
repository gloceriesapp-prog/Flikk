'use client';

// Header artwork across the top of the Home grid block. Stored as the App
// content image key home.todayGrid.headerImageUrl (same store and appsui
// upload folder as other Home artwork); blank hides the curated header.
import { useEffect, useState } from 'react';
import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';
import { toast } from '@/components/ui/Toast';

export const HEADER_IMAGE_KEY = 'home.todayGrid.headerImageUrl';
export const DEFAULT_HEADER_IMAGE = 'https://images.gloceries.com/appsui/Namma.png';
type AppContent = { copy: Record<string, string> } & Record<string, unknown>;

export function HeaderImageCard() {
  const [content, setContent] = useState<AppContent | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { void fetch('/api/app-content').then((r) => (r.ok ? r.json() : null)).then(setContent, () => setContent(null)); }, []);
  const current = content?.copy?.[HEADER_IMAGE_KEY]?.trim() || '';

  async function save(url: string) {
    if (!content) return;
    setSaving(true);
    try {
      const fresh = await fetch('/api/app-content');
      if (!fresh.ok) throw new Error('Could not refresh app content. Please retry.');
      const latest = await fresh.json() as AppContent;
      const copy = { ...latest.copy };
      if (url) copy[HEADER_IMAGE_KEY] = url; else delete copy[HEADER_IMAGE_KEY];
      const res = await fetch('/api/app-content', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...latest, copy }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Save failed.');
      setContent(body); toast.success(url ? 'Header image saved. Live on Home now.' : 'Home bento header image removed.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    } finally { setSaving(false); }
  }

  return (
    <div className="card flex flex-wrap items-start gap-4 p-4">
      <div className="min-w-[220px] flex-1">
        <p className="text-sm font-semibold text-ink">Home bento header image</p>
        <p className="mt-0.5 text-xs text-muted">Optional artwork above the Home bento cards. Recommended: 1200 × 300 px, PNG/WebP under 5 MB; transparent artwork blends with the light blue and ivory background. Fits the phone width without cropping, up to 140 px tall. Remove it to show only the cards. Saves straight to the app (not part of the draft).</p>
        <div className="mt-3 flex items-center gap-2">
          {content ? <div className={saving ? 'pointer-events-none opacity-50' : undefined} aria-busy={saving}><ProductImageUpload key={current} imageUrl={current || undefined} bucket="appsui" onChange={(url) => save(url)} small /></div> : <span className="text-xs text-muted">Loading…</span>}
          {current && <button type="button" disabled={saving} onClick={() => void save('')} className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-ink disabled:opacity-40">Remove header image</button>}
        </div>
      </div>
      {current && <div className="flex flex-col gap-2">
        {[360, 430].map((w) => (
          <div key={w}>
            <p className="text-[10px] text-muted">{w} px phone</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- R2 artwork URL, preview only */}
            <img src={current} alt="Bento header preview" style={{ width: w * 0.6, maxHeight: 140 * 0.6, objectFit: 'contain', borderRadius: 12, background: '#F2F8FF' }} />
          </div>
        ))}
      </div>}
    </div>
  );
}
