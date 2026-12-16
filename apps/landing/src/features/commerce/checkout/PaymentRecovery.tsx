'use client';
import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { commerceApi } from '../api';
import type { Recovery, Target } from '../types';
export function PaymentRecovery({
  target,
  onResolved,
  onResume,
}: {
  target: Target;
  onResolved: (paid: boolean) => void;
  onResume?: () => void;
}) {
  const resolved = useRef(false);
  function finish(paid: boolean) {
    if (resolved.current) return;
    resolved.current = true;
    onResolved(paid);
  }
  const [state, setState] = useState<Recovery | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function check() {
    setBusy(true);
    setError('');
    try {
      const result = await commerceApi<Recovery>('/payments/recovery', {
        method: 'POST',
        body: target,
      });
      setState(result);
      if (result.state === 'paid') finish(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not check your payment.');
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    async function poll() {
      if (document.hidden) return;
      try {
        const result = await commerceApi<Recovery>('/payments/recovery', {
          method: 'POST',
          body: target,
          signal: controller.signal,
        });
        if (active) {
          setState(result);
          if (result.state === 'paid') finish(true);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : 'Could not check your payment.');
      }
    }
    void poll();
    const timer = setInterval(() => void poll(), 10000);
    return () => {
      active = false;
      controller.abort();
      clearInterval(timer);
    };
    // A target is immutable for this mounted recovery panel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.orderId, target.tripId]);
  async function cancel() {
    if (!window.confirm('Cancel this unpaid checkout? We will check its payment status first.'))
      return;
    setBusy(true);
    try {
      const result = await commerceApi<{ state: string }>('/payments/abandon', {
        method: 'POST',
        body: { ...target, action: 'cancel' },
      });
      if (result.state === 'paid') finish(true);
      else finish(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not cancel. Check payment status first.');
    } finally {
      setBusy(false);
    }
  }
  const terminal = state && ['expired', 'cancelled'].includes(state.state);
  return (
    <section className="web-panel web-recovery" aria-live="polite">
      <p className="web-eyebrow">Payment status</p>
      <h2>
        {terminal
          ? 'Checkout closed'
          : state?.state === 'unpaid'
            ? 'Payment not completed'
            : 'Checking your payment'}
      </h2>
      <p>
        {terminal
          ? 'No new payment can be made for this checkout. Any late captured payment follows the refund process.'
          : 'Do not pay again while we check. Your order is confirmed only after Gloceries verifies the payment.'}
      </p>
      {error && (
        <p role="alert" className="web-error">
          {error}
        </p>
      )}
      <div className="web-actions">
        <button className="web-primary" disabled={busy} onClick={check}>
          {busy ? 'Checking…' : 'Check status'}
        </button>
        {state?.state === 'unpaid' && onResume && (
          <button className="web-secondary" disabled={busy} onClick={onResume}>
            Continue payment
          </button>
        )}
        {!terminal && (
          <button className="web-link" disabled={busy} onClick={cancel}>
            Cancel unpaid checkout
          </button>
        )}
        {terminal && (
          <button className="web-secondary" onClick={() => finish(false)}>
            Return to cart
          </button>
        )}
        <Link className="web-link" href="/orders">
          My orders
        </Link>
      </div>
    </section>
  );
}
