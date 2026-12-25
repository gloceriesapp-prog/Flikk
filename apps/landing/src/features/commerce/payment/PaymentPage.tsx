'use client';
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeftIcon } from '@/components/icons/iconly';
import { money } from '../Bill';
import { useCheckout } from '../checkout/useCheckout';
import { PaymentRecovery } from '../checkout/PaymentRecovery';
import { PaymentOptions } from './PaymentOptions';
import { validEmail } from './paymentChoice';
import './payment.css';

/** Step two of checkout: the bill is settled on /cart, only how to pay is left. */
export function PaymentPage() {
  const router = useRouter();
  const checkout = useCheckout();
  const {
    account, authLoading, authError, initialize, address, restoreAddress, quote, freshQuote,
    eligible, quoting, busy, error, email, setEmail, target, attempt, cart, done, prepared, due,
  } = checkout;
  const [addressError, setAddressError] = useState('');

  const signedOut = !authLoading && !authError && !account;
  useEffect(() => {
    if (signedOut) router.replace('/cart');
  }, [signedOut, router]);
  useEffect(() => {
    if (!account) return;
    restoreAddress().catch(() => setAddressError('Could not load your address.'));
  }, [account, restoreAddress]);

  const shops = new Set(quote?.items.map((item) => item.store_id)).size;
  const total = prepared
    ? money(prepared.amount)
    : target
      ? due === null ? '' : money(due)
      : quote && freshQuote ? money(quote.bill.total) : '';
  // An existing unpaid order only needs a receipt email; a new one needs a fresh bill.
  const ready = target
    ? !busy
    : Boolean(
        !busy && !quoting && quote && freshQuote && eligible && address &&
          !quote.minimumOrder?.shortfall,
      );

  let body: ReactNode;
  if (authLoading || !cart.ready || signedOut)
    body = <p className="pay-note" role="status">Loading payment options…</p>;
  else if (authError)
    body = (
      <section className="pay-card pay-pad">
        <p className="web-error" role="alert">{authError}</p>
        <button className="web-primary" onClick={initialize}>Retry</button>
      </section>
    );
  // While busy the order is still being created: keep the list, and the open method, on screen.
  else if ((attempt && !target && !busy && !prepared) || (!target && !cart.lines.length))
    body = (
      <section className="pay-card pay-pad">
        <p>{attempt ? 'A checkout was started. Check it in your cart first.' : 'Your cart is empty.'}</p>
        {error && <p className="web-error" role="alert">{error}</p>}
        <Link href="/cart" className="web-primary">Go to cart</Link>
      </section>
    );
  else
    body = (
      <>
        {/* Kept mounted while a payment is waiting, so it goes on checking; just not shown. */}
        {target && (
          <div hidden={Boolean(prepared)}>
            <PaymentRecovery key={target.orderId ?? target.tripId} target={target} onResolved={done} />
          </div>
        )}
        {!target && (
          <ol className="pay-route">
            <li>
              <strong>Gloceries</strong>
              <span>
                {shops > 1 ? `Delivery from ${shops} shops` : 'Delivery from your local shop'}
              </span>
            </li>
            <li>
              <strong>{address?.label ?? 'Address'}</strong>
              <span>
                {address
                  ? [address.line1, address.map_address].filter(Boolean).join(', ')
                  : addressError || 'Loading your address…'}
              </span>
            </li>
          </ol>
        )}
        {/* A QR problem is shown beside the QR box itself. */}
        {(error || addressError) && !error.includes('QR code') && (
          <p className="web-error" role="alert">{error || addressError}</p>
        )}
        {quoting && <p className="pay-note" role="status">Checking your bill and stock…</p>}
        {!target && Boolean(quote?.minimumOrder?.shortfall) && (
          <p className="web-error" role="alert">
            Add {money(quote!.minimumOrder!.shortfall)} more to reach the minimum order.{' '}
            <Link href="/cart">Back to cart</Link>
          </p>
        )}
        <PaymentOptions checkout={checkout} ready={ready} total={total} />
        <label className="pay-card pay-pad pay-email">
          Email for the payment receipt (optional)
          <input
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          {email.trim() && !validEmail(email) && (
            <small className="web-error" role="alert">Enter a valid email, or leave it empty.</small>
          )}
        </label>
      </>
    );

  return (
    <>
      <header className="pay-top">
        <Link href="/cart" aria-label="Back to cart">
          <ChevronLeftIcon size={22} />
        </Link>
        <div>
          <h1>Payment Options</h1>
          {total && <small>Total: {total}</small>}
        </div>
      </header>
      <main className="web-commerce pay-page">{body}</main>
    </>
  );
}
