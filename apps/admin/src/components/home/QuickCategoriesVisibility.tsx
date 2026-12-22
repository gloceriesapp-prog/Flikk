'use client';

import { useEffect, useState } from 'react';
import type { AppContent } from '@/lib/appContentValidation';

const SETTING = 'home.quickCategories.enabled';
export function QuickCategoriesVisibility() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function read(): Promise<AppContent> {
    const response = await fetch('/api/app-content', { cache: 'no-store' });
    if (!response.ok) throw new Error('Could not load Quick category visibility. Please retry.');
    return response.json();
  }
  useEffect(() => {
    let active = true;
    void read().then(content => {
      if (active) setEnabled(content.copy[SETTING]?.trim().toLowerCase() !== 'false');
    }).catch(err => { if (active) setError(err instanceof Error ? err.message : 'Could not load settings.'); });
    return () => { active = false; };
  }, []);

  async function save() {
    if (enabled === null || saving) return;
    const next = !enabled;
    setSaving(true); setError(null); setMessage(null);
    try {
      // Refresh first so saving this switch preserves other App content edits.
      const latest = await read();
      const response = await fetch('/api/app-content', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...latest, copy: { ...latest.copy, [SETTING]: String(next) } }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? 'Could not save visibility.');
      setEnabled(body.copy[SETTING] !== 'false');
      setMessage(next ? 'Quick categories are enabled.' : 'The entire Home quick-category section is hidden.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save visibility.'); }
    finally { setSaving(false); }
  }

  return <section className="card flex flex-col gap-3 p-4" aria-label="Quick category section visibility">
    <div className="flex items-center justify-between gap-4">
      <div>
        <h2 className="text-sm font-semibold text-ink">Show Quick categories</h2>
        <p className="mt-1 text-xs text-muted">Turn off to hide the entire quick-category row on Home. Your categories and their content stay saved.</p>
      </div>
      <button type="button" role="switch" aria-label="Show Quick categories" aria-checked={enabled ?? false}
        disabled={enabled === null || saving} onClick={() => void save()}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50 ${enabled ? 'bg-brand' : 'bg-slate-300'}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-transform ${enabled ? 'translate-x-6' : 'translate-x-1'} left-0`} />
      </button>
    </div>
    <p role="status" className="text-xs text-muted">{saving ? 'Saving…' : message ?? (enabled === null ? 'Loading…' : enabled ? 'On' : 'Off')}</p>
    {error && <div role="alert" className="text-xs text-danger">{error} {enabled === null && <button type="button" className="underline" onClick={() => window.location.reload()}>Retry</button>}</div>}
  </section>;
}
