'use client';
import { useEffect, useState } from 'react';
type Capture = { payment_id: string; amount_paise: number; currency: string; reason: string; created_at: string };
export function PaymentCaptureReview() {
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [error, setError] = useState('');
  const [references, setReferences] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  async function load() {
    const response = await fetch('/api/payment-captures', { cache: 'no-store' }); const body = await response.json();
    if (!response.ok) throw new Error(body.error ?? 'Could not load captures');
    setCaptures(body.captures); setError('');
  }
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/payment-captures', { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? 'Could not load captures');
        if (!controller.signal.aborted) { setCaptures(body.captures); setError(''); }
      }).catch(err => { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Could not load captures'); });
    return () => controller.abort();
  }, []);
  async function resolve(paymentId: string) {
    setBusy(true);
    try {
      const response = await fetch('/api/payment-captures', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paymentId, reference: references[paymentId] }) });
      const body = await response.json(); if (!response.ok) throw new Error(body.error);
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save investigation'); }
    finally { setBusy(false); }
  }
  return <section className="card space-y-3 p-5">
    <h2 className="text-sm font-semibold text-ink">Captured payments requiring review</h2>
    <p className="text-xs text-muted">Investigate in Razorpay before resolving. This action records your reference; it does not issue a refund or confirm an order.</p>
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    <button type="button" onClick={() => void load().catch(err => setError(err.message))} className="text-sm text-brand">Refresh captures</button>
    {captures.map(capture => <div key={capture.payment_id} className="space-y-2 border-t border-border pt-3">
      <p className="text-sm">Payment ending {capture.payment_id.slice(-4)} · {capture.currency} {(capture.amount_paise / 100).toFixed(2)} · {capture.reason.replaceAll('_', ' ')}</p>
      <input aria-label={`Investigation reference ${capture.payment_id.slice(-4)}`} value={references[capture.payment_id] ?? ''} onChange={event => setReferences({ ...references, [capture.payment_id]: event.target.value })} placeholder="Provider investigation or refund reference" minLength={4} maxLength={64} className="rounded-lg border border-border p-2 text-sm" />
      <button type="button" disabled={busy || (references[capture.payment_id]?.trim().length ?? 0) < 4} onClick={() => void resolve(capture.payment_id)} className="ml-2 rounded-lg bg-brand px-3 py-2 text-sm text-white disabled:opacity-40">Record resolution</button>
    </div>)}
  </section>;
}
