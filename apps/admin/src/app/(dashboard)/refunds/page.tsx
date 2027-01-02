'use client';

// Real refund visibility — every cancelled/failed-and-paid order's own
// refund_status. Nothing is sent for a cancelled order until it is approved in
// "Waiting for your approval" (POST /api/orders/[id]/approve-refund). 'failed' rows get Retry (POST /api/orders/[id]/retry-refund),
// which only re-queues the durable refund job; the backend worker is the one
// place that calls Razorpay with a deterministic refund idempotency key,
// so a retry can't double-refund. 'manual_required' rows (legacy-provider
// payments the active provider cannot refund) get "Mark refunded manually", which needs
// the bank/UPI reference of the payout the founder sent.
// Trip legs share one combined refund (trip_refunds), shown in the "Trip
// refunds" section below with its legs; its manual refund closes every leg.

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, RotateCcw } from '@/components/icons';
import clsx from 'clsx';
import type { NothingToRefund, RefundOrder, RefundsResponse } from '@/app/api/refunds/route';
import type { TripRefundRow } from '@/app/api/refunds/trips/route';
import { RAZORPAY_DASHBOARD_URL, paymentProviderLabel } from '@/lib/types';
import { CANCELLED_BY_LABELS, cancelReasonLabel, orderReasonLabel } from '@/lib/orders/cancelReasons';
import { formatDateTime } from '@/lib/format';

const STATUS_STYLE: Record<RefundOrder['refundStatus'], string> = {
  manual_required: 'bg-red-50 text-danger',
  failed: 'bg-red-50 text-danger',
  processing: 'bg-amber-50 text-amber-600',
  completed: 'bg-green-50 text-success',
};

const TRIP_STATUS_STYLE: Record<TripRefundRow['status'], string> = {
  manual_required: 'bg-red-50 text-danger',
  failed: 'bg-red-50 text-danger',
  queued: 'bg-amber-50 text-amber-600',
  processing: 'bg-amber-50 text-amber-600',
  completed: 'bg-green-50 text-success',
};

export default function RefundsPage() {
  const [refunds, setRefunds] = useState<RefundOrder[]>([]);
  const [tripRefunds, setTripRefunds] = useState<TripRefundRow[]>([]);
  const [nothing, setNothing] = useState<NothingToRefund[]>([]);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [manualId, setManualId] = useState<string | null>(null);
  const [manualRef, setManualRef] = useState('');
  const [savingManual, setSavingManual] = useState(false);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [res, tripRes] = await Promise.all([fetch('/api/refunds'), fetch('/api/refunds/trips')]);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Could not load refunds.');
      const tripData = await tripRes.json();
      if (!tripRes.ok) throw new Error(tripData.error ?? 'Could not load trip refunds.');
      setRefunds((data as RefundsResponse).refunds);
      setNothing((data as RefundsResponse).nothingToRefund);
      setTripRefunds(tripData);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load refunds.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  async function handleRetry(id: string) {
    setRetryingId(id);
    try {
      const res = await fetch(`/api/orders/${id}/retry-refund`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Retry failed.');
      await load();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Retry failed.');
    } finally {
      setRetryingId(null);
    }
  }

  async function handleApprove(id: string, expectedPaise: number) {
    setApprovingId(id);
    setLoadError(null);
    try {
      const res = await fetch(`/api/orders/${id}/approve-refund`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expectedPaise }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Could not approve the refund.');
      await load();
    } catch (err) {
      await load();
      setLoadError(err instanceof Error ? err.message : 'Could not approve the refund.');
    } finally {
      setApprovingId(null);
      setConfirmId(null);
    }
  }

  async function handleManual(id: string, expectedPaise?: number) {
    setSavingManual(true);
    setLoadError(null);
    try {
      const res = await fetch(`/api/orders/${id}/manual-refund`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reference: manualRef, expectedPaise }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Could not record manual refund.');
      setManualId(null);
      setManualRef('');
      await load();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not record manual refund.');
    } finally {
      setSavingManual(false);
    }
  }

  const waiting = [
    ...refunds.filter((r) => r.needsApproval).map((r) => ({
      id: r.id, paise: r.refundPaise, orders: [{ id: r.id, number: r.orderNumber }],
      reason: orderReasonLabel(r.status, r.cancelReason), by: r.cancelledBy,
    })),
    ...tripRefunds.filter((t) => t.needsApproval && t.legs.length > 0).map((t) => ({
      id: t.legs[0].id, paise: t.targetPaise - t.refundedPaise, orders: t.legs.map((l) => ({ id: l.id, number: l.orderNumber })),
      reason: cancelReasonLabel(t.cancelReason), by: t.cancelledBy,
    })),
  ];
  // Waiting ones are listed once, at the top.
  const waitingTrips = new Set(tripRefunds.filter((t) => t.needsApproval).map((t) => t.tripId));
  const listed = refunds.filter((r) => !r.needsApproval && !(r.tripId && waitingTrips.has(r.tripId)));
  const listedTrips = tripRefunds.filter((t) => !t.needsApproval);
  const singles = listed.filter((r) => !r.tripId);
  const failedCount = singles.filter((r) => r.refundStatus === 'failed').length;
  const manualCount = singles.filter((r) => r.refundStatus === 'manual_required').length
    + tripRefunds.filter((t) => t.status === 'manual_required').length;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="page-title">Refunds</h1>
        <p className="text-sm text-muted">
          Money for a cancelled or failed order is sent only after you approve it.{' '}
          {waiting.length + failedCount + manualCount === 0
            ? 'Nothing needs attention.'
            : [waiting.length > 0 && `${waiting.length} waiting for your approval.`, failedCount > 0 && `${failedCount} need a retry.`, manualCount > 0 && `${manualCount} need a manual refund.`].filter(Boolean).join(' ')}
        </p>
      </div>

      {loadError && <p className="text-sm text-danger">{loadError}</p>}

      <div>
        <h2 className="text-xl font-bold text-ink">Waiting for your approval</h2>
        <p className="text-sm text-muted">Paid online, then cancelled or not delivered. Approve sends the money back through Razorpay.</p>
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        {waiting.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted">{loading ? 'Loading…' : 'Nothing is waiting.'}</p>
        ) : (
          <ul>
            {waiting.map((w) => (
              <li key={w.id} className="flex flex-wrap items-center gap-4 border-t border-border px-4 py-3 text-sm first:border-t-0">
                <div className="min-w-40">
                  {w.orders.map((o) => (
                    <Link key={o.id} href={`/orders/${o.id}`} className="block font-medium text-ink hover:underline">{o.number}</Link>
                  ))}
                </div>
                <p className="w-24 font-semibold tabular-nums text-ink">₹{(w.paise / 100).toFixed(2)}</p>
                <p className="min-w-48 flex-1 text-muted">{w.reason}{w.by && ` · by ${CANCELLED_BY_LABELS[w.by] ?? w.by}`}</p>
                {confirmId === w.id ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-ink">Send ₹{(w.paise / 100).toFixed(2)} back to the customer?</span>
                    <button type="button" disabled={approvingId === w.id} onClick={() => handleApprove(w.id, w.paise)}
                      className="rounded-[10px] bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-strong disabled:opacity-40">
                      {approvingId === w.id ? 'Approving…' : 'Yes, send'}
                    </button>
                    <button type="button" onClick={() => setConfirmId(null)} className="text-xs text-muted hover:text-ink">No</button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setConfirmId(w.id)}
                    className="rounded-[10px] border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:bg-accent/50">
                    Approve
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h2 className="text-xl font-bold text-ink">Order refunds</h2>
        <p className="text-sm text-muted">Approved, sent or finished.</p>
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-accent/40 text-left text-xs font-semibold uppercase text-muted">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted">
                  Loading…
                </td>
              </tr>
            ) : listed.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted">
                  No refunds yet.
                </td>
              </tr>
            ) : (
              listed.map((refund) => (
                <tr key={refund.id} className="border-t border-border">
                  <td className="px-4 py-3 font-medium text-ink">
                    {refund.orderNumber}
                    {refund.tripId && <span className="block text-[11px] font-normal text-blue-700">Trip leg — see Trip refunds</span>}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-ink">₹{refund.total.toFixed(0)}</td>
                  <td className="max-w-xs truncate px-4 py-3 text-muted">{orderReasonLabel(refund.status, refund.cancelReason)}</td>
                  <td className="px-4 py-3 text-xs text-muted">
                    <p className="font-semibold capitalize text-ink">
                      {paymentProviderLabel(refund.paymentProvider)}
                    </p>
                    {refund.providerOrderId && refund.paymentProvider === 'razorpay' ? (
                      <a
                        href={RAZORPAY_DASHBOARD_URL}
                        target="_blank"
                        rel="noreferrer"
                        title="Open Razorpay dashboard — search Payments by this order id"
                        className="inline-flex items-center gap-1 font-mono hover:text-ink"
                      >
                        {refund.providerOrderId}
                        <ExternalLink size={11} />
                      </a>
                    ) : null}
                    {refund.providerPaymentId && <p className="font-mono">pay: {refund.providerPaymentId}</p>}
                    {refund.providerRefundId && <p className="font-mono">ref: {refund.providerRefundId}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={clsx('rounded-full px-2.5 py-1 text-xs font-semibold capitalize', STATUS_STYLE[refund.refundStatus])}>
                      {refund.refundStatus === 'manual_required' ? 'manual refund needed' : refund.refundStatus}
                    </span>
                    {refund.problem && <p className="mt-1 max-w-60 text-xs text-muted">{refund.problem}</p>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {!refund.tripId && refund.refundStatus === 'failed' && (
                      <button
                        type="button"
                        onClick={() => handleRetry(refund.id)}
                        disabled={retryingId === refund.id}
                        className="inline-flex items-center gap-1.5 rounded-[10px] border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:bg-accent/50 disabled:opacity-50"
                      >
                        <RotateCcw size={13} className={retryingId === refund.id ? 'animate-spin' : ''} />
                        {retryingId === refund.id ? 'Retrying…' : 'Retry'}
                      </button>
                    )}
                    {!refund.tripId && refund.refundStatus === 'manual_required' &&
                      (manualId === refund.id ? (
                        <form
                          className="flex items-center justify-end gap-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleManual(refund.id);
                          }}
                        >
                          <input
                            autoFocus
                            required
                            minLength={4}
                            maxLength={64}
                            value={manualRef}
                            onChange={(e) => setManualRef(e.target.value)}
                            placeholder="Bank/UPI reference (UTR)"
                            aria-label="Bank or UPI reference"
                            className="w-48 rounded-full border border-border px-3 py-1.5 text-xs"
                          />
                          <button
                            type="submit"
                            disabled={savingManual || manualRef.trim().length < 4}
                            className="rounded-[10px] bg-brand px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40 hover:bg-brand-strong"
                          >
                            {savingManual ? 'Saving…' : 'Save'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setManualId(null);
                              setManualRef('');
                            }}
                            className="text-xs text-muted hover:text-ink"
                          >
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setManualId(refund.id);
                            setManualRef('');
                          }}
                          className="rounded-[10px] border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:bg-accent/50"
                        >
                          Mark refunded manually
                        </button>
                      ))}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div>
        <h2 className="text-xl font-bold text-ink">Trip refunds</h2>
        <p className="text-sm text-muted">One combined refund per multi-shop trip (cancelled trips and approved failed-delivery refunds).</p>
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-accent/40 text-left text-xs font-semibold uppercase text-muted">
            <tr>
              <th className="px-4 py-3">Trip</th>
              <th className="px-4 py-3">Shops</th>
              <th className="px-4 py-3">Refund</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {!loading && listedTrips.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted">No trip refunds yet.</td>
              </tr>
            )}
            {listedTrips.map((trip) => {
              const manualLeg = trip.legs.find((leg) => leg.refundStatus === 'manual_required');
              return (
                <tr key={trip.tripId} className="border-t border-border align-top">
                  <td className="px-4 py-3 text-ink">
                    <p className="font-mono text-xs">{trip.tripId.slice(0, 8).toUpperCase()}</p>
                    <p className="text-xs capitalize text-muted">trip {trip.tripStatus} · ₹{trip.tripTotal.toFixed(0)}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">
                    {trip.legs.map((leg) => (
                      <p key={leg.id}>
                        <Link href={`/orders/${leg.id}`} className="font-medium text-ink hover:underline">{leg.orderNumber}</Link>
                        {' '}· {leg.storeName} · {leg.status}
                      </p>
                    ))}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-ink">
                    {/* By hand: show only what is still to be sent, so it is never paid twice. */}
                    {trip.status === 'manual_required' && trip.refundedPaise > 0 ? <>
                      ₹{((trip.targetPaise - trip.refundedPaise) / 100).toFixed(2)} to send
                      <span className="block text-xs text-muted">already refunded ₹{(trip.refundedPaise / 100).toFixed(2)} of ₹{(trip.targetPaise / 100).toFixed(2)}</span>
                    </> : <>
                      ₹{(trip.targetPaise / 100).toFixed(2)}
                      {trip.refundedPaise > 0 && <span className="block text-xs text-muted">refunded ₹{(trip.refundedPaise / 100).toFixed(2)}</span>}
                    </>}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">
                    <p className="font-semibold text-ink">{paymentProviderLabel(trip.paymentProvider)}</p>
                    <p className="font-mono">pay: {trip.paymentId}</p>
                    {trip.providerRefundId && <p className="font-mono">ref: {trip.providerRefundId}</p>}
                    {trip.problem && <p className="max-w-60">{trip.problem}</p>}
                    <p>updated {formatDateTime(trip.updatedAt)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={clsx('rounded-full px-2.5 py-1 text-xs font-semibold capitalize', TRIP_STATUS_STYLE[trip.status])}>
                      {trip.status === 'manual_required' ? 'manual refund needed' : trip.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {trip.status === 'manual_required' && manualLeg &&
                      (manualId === manualLeg.id ? (
                        <form
                          className="flex items-center justify-end gap-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleManual(manualLeg.id, trip.targetPaise - trip.refundedPaise);
                          }}
                        >
                          <input
                            autoFocus
                            required
                            minLength={4}
                            maxLength={64}
                            value={manualRef}
                            onChange={(e) => setManualRef(e.target.value)}
                            placeholder="Bank/UPI reference (UTR)"
                            aria-label="Bank or UPI reference"
                            className="w-48 rounded-full border border-border px-3 py-1.5 text-xs"
                          />
                          <button type="submit" disabled={savingManual || manualRef.trim().length < 4}
                            className="rounded-[10px] bg-brand px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40 hover:bg-brand-strong">
                            {savingManual ? 'Saving…' : 'Save'}
                          </button>
                          <button type="button" onClick={() => { setManualId(null); setManualRef(''); }} className="text-xs text-muted hover:text-ink">
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => { setManualId(manualLeg.id); setManualRef(''); }}
                          className="rounded-[10px] border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:bg-accent/50"
                        >
                          Mark refunded manually
                        </button>
                      ))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div>
        <h2 className="text-xl font-bold text-ink">Cancelled, nothing to refund</h2>
        <p className="text-sm text-muted">Cash on delivery or never paid: no money was taken. Latest 50.</p>
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        {!loading && nothing.length === 0 && <p className="px-4 py-6 text-center text-sm text-muted">None.</p>}
        <ul>
          {nothing.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-4 border-t border-border px-4 py-2.5 text-sm first:border-t-0">
              <Link href={`/orders/${o.id}`} className="min-w-40 font-medium text-ink hover:underline">{o.orderNumber}</Link>
              <p className="w-24 tabular-nums text-ink">₹{Number(o.total).toFixed(0)}</p>
              <p className="min-w-48 flex-1 text-muted">{cancelReasonLabel(o.cancelReason)}{o.cancelledBy && ` · by ${CANCELLED_BY_LABELS[o.cancelledBy] ?? o.cancelledBy}`}</p>
              <span className="text-xs text-muted">{o.paymentMethod === 'cod' ? 'Cash on delivery' : 'Never paid'}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
