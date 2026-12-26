'use client';
// A masked customer number with a "Show" button. Showing it is recorded.
import { useState } from 'react';

export function RevealPhone({ customerId, orderId, masked }: { customerId: string; orderId?: string; masked: string | null }) {
  const [phone, setPhone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!masked || masked === '—') return <>—</>;
  if (phone) return <a href={`tel:${phone}`} className="tabular-nums underline">{phone}</a>;

  const show = async () => {
    setError(null);
    const res = await fetch(`/api/customers/${customerId}/reveal`, { method: 'POST', body: JSON.stringify(orderId ? { orderId } : {}) });
    const body = (await res.json().catch(() => null)) as { phone?: string; error?: string } | null;
    if (res.ok && body?.phone) setPhone(body.phone);
    else setError(body?.error ?? 'Could not show the number.');
  };

  return (
    <span className="inline-flex items-center gap-2 tabular-nums">
      {masked}
      <button type="button" onClick={() => void show()} className="text-xs font-medium underline">Show</button>
      {error && <span role="alert" className="text-xs text-danger">{error}</span>}
    </span>
  );
}
