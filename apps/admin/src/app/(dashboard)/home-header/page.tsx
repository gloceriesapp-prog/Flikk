'use client';

// Home header colours and artwork. The welcome panel under the tabs uses the
// bottom colour, so the two always join up.
import { useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toast';
import { DEFAULT_HEADER_THEME, type HomeHeaderThemeConfig } from '../../../../../../packages/home-content/headerTheme.js';

const COLOURS = [['topColor', 'Top colour'], ['bottomColor', 'Bottom colour (also the welcome panel)'], ['statusStripColor', 'Status bar strip']] as const;
const field = 'w-full rounded-xl border border-hairline bg-transparent px-3 py-2 text-sm';

export default function HomeHeaderPage() {
  const [theme, setTheme] = useState<HomeHeaderThemeConfig>(DEFAULT_HEADER_THEME);
  const [revision, setRevision] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const set = (patch: Partial<HomeHeaderThemeConfig>) => setTheme(value => ({ ...value, ...patch }));

  useEffect(() => {
    fetch('/api/home-header', { cache: 'no-store' }).then(async res => {
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      setTheme(body.theme); setRevision(body.revision);
    }).catch((err: Error) => toast.error(err.message)).finally(() => setBusy(false));
  }, []);

  async function save() {
    setBusy(true);
    try {
      const res = await fetch('/api/home-header', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ theme, revision }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      setTheme(body.theme); setRevision(body.revision);
      toast.success('Header saved. Apps show it the next time they refresh.');
    } catch (err) { toast.error((err as Error).message); } finally { setBusy(false); }
  }

  const top = theme.topColor ?? '#288237', bottom = theme.bottomColor ?? theme.topColor ?? '#288237';
  return <div className="max-w-xl space-y-5">
    <div><h1 className="text-xl font-semibold">Home header colour</h1><p className="text-sm text-muted">Switched off, the app uses its normal green.</p></div>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={theme.enabled} onChange={e => set({ enabled: e.target.checked })} />Use these colours</label>
    <div className="h-24 rounded-2xl" style={{ background: `linear-gradient(${top}, ${bottom})` }} aria-label="Preview" />
    {COLOURS.map(([key, label]) => <label key={key} className="block space-y-1 text-sm text-muted"><span>{label}</span>
      <span className="flex gap-2">
        <input type="color" value={theme[key] ?? '#288237'} onChange={e => set({ [key]: e.target.value })} className="h-10 w-12" />
        <input className={field} placeholder="Normal green" value={theme[key] ?? ''} onChange={e => set({ [key]: e.target.value || null })} />
      </span></label>)}
    <label className="block space-y-1 text-sm text-muted"><span>Header text</span>
      <select className={field} value={theme.textMode} onChange={e => set({ textMode: e.target.value as HomeHeaderThemeConfig['textMode'] })}>
        <option value="auto">Automatic</option><option value="white">White</option><option value="dark">Dark</option>
      </select></label>
    <label className="block space-y-1 text-sm text-muted"><span>Background picture (https link, optional)</span>
      <input className={field} value={theme.imageUrl ?? ''} onChange={e => set({ imageUrl: e.target.value || null })} /></label>
    <p className="text-sm text-muted">The welcome panel text is white, so keep the bottom colour dark.</p>
    <button type="button" disabled={busy} onClick={() => void save()} className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy ? 'Please wait…' : 'Save header'}</button>
  </div>;
}
