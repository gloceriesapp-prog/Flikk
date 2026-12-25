'use client';

// This month's money in and out, shown above a payout list so what is about to
// be paid can be checked against what was collected. Same figures as Payments.

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { formatRupees } from '@/lib/format';
import type { MoneySummary } from '@/lib/moneySummary';
import { rupees, type PaymentOverview } from '@/lib/payments';

export function MoneyStrip({ payee }: { payee: 'stores' | 'riders' }) {
  const [data, setData] = useState<{ payments: PaymentOverview; money: MoneySummary } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch('/api/payments?range=month')
      .then(async (res) => (res.ok ? setData(await res.json()) : setFailed(true)))
      .catch(() => setFailed(true));
  }, []);

  const p = data?.payments;
  const owed = data?.money[payee];
  const items: [string, string][] = [
    ['Collected this month', p ? rupees(p.onlinePaise + p.cashPaise - p.refundedPaise) : '—'],
    [`Still owed to ${payee}`, owed ? formatRupees(owed.outstanding) : '—'],
    [`Paid to ${payee}, all time`, owed ? formatRupees(owed.paid) : '—'],
  ];

  return (
    <div className="card flex flex-wrap items-center gap-x-10 gap-y-3 p-4">
      {items.map(([label, value]) => (
        <div key={label}>
          <p className="text-xs text-muted">{label}</p>
          <p className="text-lg font-medium tabular-nums text-ink">{value}</p>
        </div>
      ))}
      {payee === 'riders' && !!owed?.outstanding && (
        <p className="w-full text-xs text-muted">Rider earnings join the list below after the weekly run, every Monday morning.</p>
      )}
      {failed && <p className="text-xs text-danger">Could not load these figures.</p>}
      <Link href="/payments" className="ml-auto text-sm font-medium text-ink underline">All payments</Link>
    </div>
  );
}
