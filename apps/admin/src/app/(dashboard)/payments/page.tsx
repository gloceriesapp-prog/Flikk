'use client';

// Payments — who paid how much, what should reach Gloceries from Razorpay,
// and whether that matches our orders. Paying stores and riders stays on the
// payout pages.

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { formatDateTime, formatNumber } from '@/lib/format';
import { MONEY_RANGES, type MoneyRange, type MoneySummary } from '@/lib/moneySummary';
import {
  methodLabel, rupees, transactionState,
  type CustomerPaymentRow, type Page, type PaymentOverview, type TransactionRow,
} from '@/lib/payments';
import { useAdminRealtime } from '@/lib/realtime/useAdminRealtime';

type Tab = 'customers' | 'transactions';
type Overview = { payments: PaymentOverview; money: MoneySummary };
type Loaded =
  | { tab: 'customers'; key: string; page: Page<CustomerPaymentRow> }
  | { tab: 'transactions'; key: string; page: Page<TransactionRow> };

const PAGE = 50;
// The job runs every 5 minutes; this long without one means it is not running.
const STALE_MS = 15 * 60 * 1000;

async function read<T>(url: string): Promise<T> {
  const res = await fetch(url);
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw new Error(body?.error ?? 'Could not load payments.');
  return body as T;
}

const pill = (on: boolean) =>
  clsx('rounded-lg px-3 py-1.5 text-[13px] font-medium', on ? 'bg-accent text-ink' : 'text-muted hover:text-ink');
const button = 'rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-ink hover:bg-accent disabled:opacity-50';

export default function PaymentsPage() {
  const [range, setRange] = useState<MoneyRange>('month');
  const [tab, setTab] = useState<Tab>('customers');
  const [pageNumber, setPageNumber] = useState(1);
  const [customer, setCustomer] = useState<{ id: string; name: string } | null>(null);
  const [overview, setOverview] = useState<(Overview & { range: MoneyRange }) | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [sync, setSync] = useState<'idle' | 'asking' | 'asked'>('idle');

  const query = `range=${range}&page=${pageNumber}${customer ? `&customer=${customer.id}` : ''}`;
  const key = `${tab}&${query}`;

  const load = useCallback(async () => {
    try {
      const [head, page] = await Promise.all([
        read<Overview>(`/api/payments?range=${range}`),
        read<Page<CustomerPaymentRow & TransactionRow>>(`/api/payments?view=${tab}&${query}`),
      ]);
      setOverview({ ...head, range });
      setLoaded({ tab, key, page } as Loaded);
      setNow(Date.now());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load payments.');
    }
  }, [range, tab, query, key]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);
  useAdminRealtime(load);

  async function syncNow() {
    setSync('asking');
    const res = await fetch('/api/payments', { method: 'POST' });
    setSync(res.ok ? 'asked' : 'idle');
    if (!res.ok) setError('Could not request a sync.');
    else await load();
  }

  const totals = overview?.range === range ? overview : null;
  const p = totals?.payments;
  const money = totals?.money;
  const table = loaded?.key === key ? loaded : null;
  const pages = Math.max(1, Math.ceil((table?.page.total ?? 0) / PAGE));
  const lastSync = overview?.payments.lastSyncedAt ?? null;
  const stale = overview !== null && (!lastSync || now - Date.parse(lastSync) > STALE_MS);

  const cards: [string, number | undefined, string][] = [
    ['Paid online', p?.onlinePaise, p ? `${formatNumber(p.onlineCount)} payments` : ''],
    ['Cash collected', p?.cashPaise, p ? `${rupees(p.cashPendingPaise)} still due at the door` : ''],
    ['Refunded', p?.refundedPaise, 'Money returned to customers'],
    ['Razorpay fees', p?.feePaise, p ? `Includes ${rupees(p.taxPaise)} GST` : ''],
    ['Expected from Razorpay', p?.expectedPaise,
      p?.unsyncedCount ? `Leaves out ${rupees(p.unsyncedPaise)} whose fee is not synced yet` : 'Paid online less refunds and fees. Not a bank statement.'],
    ['Gloceries keeps', money ? Math.round(money.earned.net * 100) : undefined,
      money?.earned.discounts
        ? `Commission and fees, less rider pay and ${rupees(Math.round(money.earned.discounts * 100))} of discounts you funded`
        : 'Commission and fees, less rider pay'],
    ['Owed to stores', money ? Math.round(money.stores.outstanding * 100) : undefined, 'All unpaid, any date'],
    ['Owed to riders', money ? Math.round(money.riders.outstanding * 100) : undefined, 'All unpaid, any date'],
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="page-title">Payments</h1>
        <p className="page-subtitle">Who paid, how much reaches Gloceries, and whether Razorpay agrees.</p>
      </div>

      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <p className="text-sm font-medium text-ink">
            {lastSync ? `Razorpay last synced ${formatDateTime(lastSync)}` : overview ? 'Razorpay has not been synced yet' : 'Loading…'}
          </p>
          <p className={clsx('text-xs', stale ? 'text-danger' : 'text-muted')}>
            {stale
              ? 'No sync in the last 15 minutes. Check that the backend worker is running and has Razorpay keys.'
              : sync === 'asked' ? 'Sync requested. This page updates when the worker finishes.' : 'Syncs every 5 minutes.'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {!!overview?.payments.reviewCount && (
            <Link href="/stuck-payments" className="text-sm font-medium text-danger underline">
              {formatNumber(overview.payments.reviewCount)} need review
            </Link>
          )}
          <button type="button" className={button} onClick={syncNow} disabled={sync === 'asking'}>
            {sync === 'asking' ? 'Asking…' : 'Sync now'}
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-3 text-sm text-danger">
          {error}
          <button type="button" className={button} onClick={load}>Retry</button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Period" className="inline-flex rounded-[10px] border border-border p-0.5">
          {MONEY_RANGES.map((option) => (
            <button key={option.value} type="button" role="tab" aria-selected={range === option.value} className={pill(range === option.value)}
              onClick={() => { setRange(option.value); setPageNumber(1); }}>
              {option.label}
            </button>
          ))}
        </div>
        <a className={button} href={`/api/payments?view=csv&${query}`}>Export CSV</a>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map(([label, paise, note]) => (
          <div key={label} className="card p-4">
            <p className="text-sm text-muted">{label}</p>
            <p className="text-2xl font-medium tabular-nums text-ink">{paise === undefined ? '—' : rupees(paise)}</p>
            <p className="text-xs text-muted">{note}</p>
          </div>
        ))}
      </div>

      <div className="card p-5">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {(['customers', 'transactions'] as const).map((value) => (
            <button key={value} type="button" className={pill(tab === value)} aria-pressed={tab === value}
              onClick={() => { setTab(value); setPageNumber(1); setCustomer(null); }}>
              {value === 'customers' ? 'By customer' : 'All payments'}
            </button>
          ))}
          {customer && (
            <button type="button" className={button} onClick={() => { setCustomer(null); setPageNumber(1); }}>
              {customer.name} · clear
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted">
                {(tab === 'customers'
                  ? ['Customer', 'Phone', 'Orders', 'Online', 'Cash', 'Refunded', 'Total paid', 'Last payment']
                  : ['Date', 'Order', 'Customer', 'Method', 'Amount', 'Refunded', 'Razorpay fee', 'State', 'Razorpay ID']
                ).map((heading) => <th key={heading} className="pb-3 pr-4 font-medium">{heading}</th>)}
              </tr>
            </thead>
            <tbody className="[&_td]:py-3 [&_td]:pr-4 [&_tr]:border-b [&_tr]:border-border">
              {table?.tab === 'customers' && table.page.rows.map((row) => (
                <tr key={row.customerId}>
                  <td>
                    <button type="button" className="font-medium text-ink underline"
                      onClick={() => { setCustomer({ id: row.customerId, name: row.name ?? row.phone ?? 'Customer' }); setTab('transactions'); setPageNumber(1); }}>
                      {row.name ?? 'No name'}
                    </button>
                  </td>
                  <td className="font-mono text-xs text-ink-soft">{row.phone}</td>
                  <td className="tabular-nums">{formatNumber(row.orders)}</td>
                  <td className="tabular-nums">{rupees(row.onlinePaise)}</td>
                  <td className="tabular-nums">{rupees(row.cashPaise)}</td>
                  <td className="tabular-nums">{rupees(row.refundedPaise)}</td>
                  <td className="font-semibold tabular-nums text-ink">{rupees(row.netPaise)}</td>
                  <td className="text-ink-soft">{formatDateTime(row.lastAt)}</td>
                </tr>
              ))}
              {table?.tab === 'transactions' && table.page.rows.map((row, index) => (
                <tr key={`${row.paymentId ?? row.reference}-${index}`}>
                  <td className="text-ink-soft">{formatDateTime(row.at)}</td>
                  <td className="font-medium text-ink">{row.reference ?? 'No order'}</td>
                  <td>{row.name ?? '—'}<span className="block font-mono text-xs text-muted">{row.phone}</span></td>
                  <td>{methodLabel(row.method)}</td>
                  <td className="tabular-nums">{rupees(row.onlinePaise + row.cashPaise + row.cashPendingPaise)}</td>
                  <td className="tabular-nums">{row.refundedPaise ? rupees(row.refundedPaise) : '—'}</td>
                  <td className="tabular-nums">{row.feePaise === null ? '—' : rupees(row.feePaise)}</td>
                  <td className={clsx(row.review || row.kind === 'unattached' ? 'text-danger' : 'text-ink-soft')}>{transactionState(row)}</td>
                  <td className="font-mono text-xs text-muted">{row.paymentId ?? '—'}</td>
                </tr>
              ))}
              {(!table || table.page.rows.length === 0) && (
                <tr>
                  <td colSpan={9} className="text-center text-muted">
                    {table ? 'No payments in this period.' : error ? 'Not loaded.' : 'Loading…'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {pages > 1 && (
          <div className="mt-4 flex items-center justify-end gap-3 text-sm text-muted">
            <button type="button" className={button} disabled={pageNumber <= 1} onClick={() => setPageNumber(pageNumber - 1)}>Previous</button>
            Page {pageNumber} of {pages}
            <button type="button" className={button} disabled={pageNumber >= pages} onClick={() => setPageNumber(pageNumber + 1)}>Next</button>
          </div>
        )}
      </div>
    </div>
  );
}
