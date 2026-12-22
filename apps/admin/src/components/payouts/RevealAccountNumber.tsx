'use client';

// Bank account numbers are stored encrypted and arrive masked
// ("XXXXXXXX1234"). Show fetches the full number (audited server-side) for
// the admin about to pay, and copies it.
import { useState } from 'react';
import { Copy } from '@/components/icons';

export function RevealAccountNumber({ kind, payeeId, masked }: { kind: 'store' | 'rider'; payeeId: string; masked: string | null }) {
  const [full, setFull] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  if (!masked) return <span className="text-muted">—</span>;
  async function reveal() {
    setError(null);
    const res = await fetch(`/api/payees/${kind}/${payeeId}/account-number`);
    const body = await res.json().catch(() => null);
    if (!res.ok || !body?.accountNumber) { setError(body?.error ?? 'Could not load'); return; }
    setFull(body.accountNumber);
  }
  if (!full) {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-xs">
        {masked}
        <button type="button" onClick={() => void reveal()} className="rounded px-1.5 py-0.5 font-sans text-brand hover:bg-accent">Show</button>
        {error && <span className="font-sans text-danger">{error}</span>}
      </span>
    );
  }
  return (
    <button
      type="button"
      title="Copy account number"
      onClick={() => { void navigator.clipboard.writeText(full).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1200); }); }}
      className="inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 font-mono text-xs text-ink hover:bg-accent"
    >
      {full}
      <Copy size={11} className={copied ? 'text-success' : 'text-muted'} />
    </button>
  );
}
