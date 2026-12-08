'use client';
// Kannada title + search aliases for one product. Saves on its own (a human
// edit the machine batch never overwrites); empty means the app shows English.
import { useEffect, useState } from 'react';
import { parseAliases } from '@/lib/kannadaName';

type Loaded = { name: string; aliases: string[]; revision: number; origin: string | null; stale: boolean };

export function KannadaNameField({ productId, fieldClass }: { productId: string; fieldClass: string }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [name, setName] = useState('');
  const [aliases, setAliases] = useState('');
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | string>('idle');

  useEffect(() => {
    let live = true;
    fetch(`/api/products/${productId}/kannada`).then(r => r.json()).then((data: Loaded & { error?: string }) => {
      if (!live) return;
      if (data.error) { setState(data.error); return; }
      setLoaded(data); setName(data.name); setAliases(data.aliases.join(', '));
    }).catch(() => live && setState('Could not load the Kannada name.'));
    return () => { live = false; };
  }, [productId]);

  async function save() {
    setState('saving');
    const response = await fetch(`/api/products/${productId}/kannada`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, aliases: parseAliases(aliases), revision: loaded?.revision ?? 0 }),
    }).catch(() => null);
    const data = await response?.json().catch(() => ({})) as { error?: string } | undefined;
    if (!response?.ok) { setState(data?.error ?? 'Could not save the Kannada name.'); return; }
    setLoaded(l => l && { ...l, revision: l.revision + 1, origin: 'human', stale: false });
    setState('saved');
  }

  return (
    <fieldset className="grid gap-2 rounded-xl border border-border p-3">
      <legend className="px-1 text-sm font-medium">Kannada name & search aliases</legend>
      <input value={name} onChange={e => setName(e.target.value)} className={fieldClass} placeholder="ಕನ್ನಡ ಹೆಸರು (e.g. Nandini ಹಾಲು 500 ml)" aria-label="Kannada name" />
      <input value={aliases} onChange={e => setAliases(e.target.value)} className={fieldClass} placeholder="Search aliases, comma separated (e.g. haalu, halu)" aria-label="Search aliases" />
      <div className="flex items-center gap-3 text-xs text-muted">
        <button type="button" disabled={state === 'saving' || !name.trim()} onClick={() => void save()} className="rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40">
          {state === 'saving' ? 'Saving…' : 'Save Kannada'}
        </button>
        <span>
          {state === 'saved' ? 'Saved' : state !== 'idle' && state !== 'saving' ? state
            : loaded?.stale ? 'English name changed — the app shows English until you save again.'
            : loaded?.origin === 'machine' ? 'Machine translation — check and save to confirm.'
            : loaded?.origin === 'human' ? 'Edited by admin.' : 'Not translated: the app shows the English name.'}
        </span>
      </div>
    </fieldset>
  );
}
