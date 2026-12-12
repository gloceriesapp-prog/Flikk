'use client';

import { useEffect, useState } from 'react';
import { confirmAction, toast } from '@/components/ui/Toast';
import { setGlobalShadows } from '@/features/product-shadow/client';

export const GLOBAL_SHADOW_CONFIRM = 'This changes every product image in the app.';

// Master switch for every product's contact shadow (app_content). Applies at
// once to every customer (they pick it up with the next app-config refresh);
// no app update needed. Each product's own toggle still applies when it's on.
export function ProductShadowsSwitch() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void fetch('/api/product-shadows', { cache: 'no-store' }).then(async r => {
      const data = await r.json().catch(() => ({}));
      if (!r.ok) { setError(data.error ?? 'Could not load.'); return; }
      setEnabled(data.enabled); setUpdatedAt(data.updatedAt);
    }).catch(() => setError('Could not load.'));
  }, []);

  const change = async (next: boolean) => {
    if (!(await confirmAction({ title: `Turn product shadows ${next ? 'on' : 'off'}?`, message: GLOBAL_SHADOW_CONFIRM, confirmLabel: next ? 'Turn on' : 'Turn off' }))) return;
    setSaving(true);
    try {
      const saved = await setGlobalShadows(next);
      setEnabled(saved.enabled); setUpdatedAt(saved.updatedAt);
      toast.success(`Product shadows ${saved.enabled ? 'on' : 'off'} for all products.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change product shadows.');
    } finally { setSaving(false); }
  };

  return <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
    <div>
      <h2 className="text-sm font-semibold text-ink">Product shadows</h2>
      <p className="text-xs text-muted">A soft shadow under cut-out product photos, for all products. {updatedAt ? `Last changed ${new Date(updatedAt).toLocaleString('en-IN')}.` : ''}</p>
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
    <div className="flex rounded-full border border-gray-200 p-0.5" role="group" aria-label="Product shadows for all products">
      {[true, false].map(value => <button key={String(value)} type="button" disabled={enabled === null || saving || enabled === value}
        aria-pressed={enabled === value} onClick={() => void change(value)}
        className={`rounded-full px-4 py-1.5 text-xs font-semibold ${enabled === value ? 'bg-ink text-white' : 'text-ink'} disabled:cursor-default`}>
        {value ? 'On' : 'Off'}
      </button>)}
    </div>
  </div>;
}
