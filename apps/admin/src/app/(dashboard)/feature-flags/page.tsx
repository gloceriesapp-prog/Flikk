'use client';

// Feature flags: switch a feature off in an emergency without a release. Each
// change needs a reason and is recorded. Data: app/api/feature-flags/route.ts.
import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toast';
import { FLAGS } from '@/lib/featureFlags';

interface Data {
  flags: Record<string, boolean>;
  history: { id: string; flag: string; detail: { to?: boolean; reason?: string }; adminEmail: string; createdAt: string }[];
}
const MIN_REASON = 8;
const labelOf = (key: string) => FLAGS.find((f) => f.key === key)?.label ?? key;

export default function FeatureFlagsPage() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/feature-flags');
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      setData(body);
      setError(null);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Could not load the feature flags.');
    }
  }, []);
  useEffect(() => { Promise.resolve().then(load); }, [load]);

  function edit(key: string | null) {
    setEditing(key);
    setReason('');
    setError(null);
  }

  async function save(flag: string, enabled: boolean) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/feature-flags', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ flag, enabled, reason }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error);
      toast.success(`${labelOf(flag)} is now ${enabled ? 'on' : 'off'}.`);
      edit(null);
      await load();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Could not change the flag.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="page-title">Feature flags</h1>
        <p className="text-sm text-muted">Switch a feature off without a release. The server obeys at once; open apps catch up within about two minutes.</p>
      </div>
      {error && <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}
      {!data ? (!error && <p className="text-sm text-muted">Loading…</p>) : (
        <>
          <ul className="card divide-y divide-border">
            {FLAGS.map((flag) => {
              const on = data.flags[flag.key];
              return (
                <li key={flag.key} className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-sm font-semibold text-ink">{flag.label} <span className={on ? 'text-muted' : 'text-danger'}>· {on ? 'On' : 'Off'}</span></h2>
                      <p className="mt-1 text-xs text-muted">When off: {flag.off}</p>
                    </div>
                    {editing !== flag.key && (
                      <button type="button" disabled={saving} onClick={() => edit(flag.key)} aria-label={`Switch ${flag.label} ${on ? 'off' : 'on'}`}
                        className="shrink-0 rounded-[10px] border border-border px-4 py-2 text-sm font-medium text-ink disabled:opacity-40">
                        Switch {on ? 'off' : 'on'}
                      </button>
                    )}
                  </div>
                  {editing === flag.key && (
                    <form className="mt-4 flex max-w-xl flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void save(flag.key, !on); }}>
                      <label className="text-xs font-medium text-muted">
                        Why are you switching this {on ? 'off' : 'on'}? (at least {MIN_REASON} characters)
                        <input autoFocus required minLength={MIN_REASON} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)}
                          className="mt-1.5 w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/10" />
                      </label>
                      <div className="flex gap-3">
                        <button type="submit" disabled={saving || reason.trim().length < MIN_REASON}
                          className="rounded-[10px] bg-brand px-5 py-2 text-sm font-medium text-white hover:bg-brand-strong disabled:opacity-40">
                          {saving ? 'Saving…' : `Switch ${flag.label.toLowerCase()} ${on ? 'off' : 'on'}`}
                        </button>
                        <button type="button" disabled={saving} onClick={() => edit(null)} className="px-3 py-2 text-sm font-medium text-muted">Cancel</button>
                      </div>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="card p-5">
            <h2 className="mb-3 text-sm font-semibold text-ink">Recent changes</h2>
            {data.history.length === 0 ? <p className="text-sm text-muted">No changes recorded yet.</p> : (
              <ul className="flex flex-col gap-2">
                {data.history.map((h) => (
                  <li key={h.id} className="text-xs text-muted">
                    {new Date(h.createdAt).toLocaleString('en-IN')} · {h.adminEmail} · {labelOf(h.flag)} switched {h.detail.to ? 'on' : 'off'}: {h.detail.reason}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted">Payment methods can also be changed on Payments &amp; checkout, which keeps its own history.</p>
          </div>
        </>
      )}
    </div>
  );
}
