'use client';
import { ChevronRightIcon } from '@/components/icons/iconly';
import Link from 'next/link';
import { SignIn } from './SignIn';
import { AddressBook } from './AddressBook';
import { Bill, money } from './Bill';
import { PaymentRecovery } from './checkout/PaymentRecovery';
import { CONSUMER_POLICY } from '../../../../../packages/home-content/consumerPolicy.js';
import { CartItems } from './cart/CartItems';
import { useCheckout } from './checkout/useCheckout';
export function Checkout() {
  const {
    account,
    profile,
    authLoading,
    authError,
    address,
    setAddress,
    quote,
    eligible,
    quoting,
    error,
    busy,
    method,
    setMethod,
    methods,
    email,
    setEmail,
    promo,
    setPromo,
    appliedPromo,
    setAppliedPromo,
    attempt,
    target,
    setRetry,
    cart,
    done,
    pay,
    retryAttempt,
    closeAttempt,
    signOut,
    freshQuote,
    initialize,
  } = useCheckout();
  if (authLoading || !cart.ready)
    return (
      <div className="web-empty" role="status">
        Loading your checkout…
      </div>
    );
  if (authError)
    return (
      <section className="web-panel">
        <p className="web-error" role="alert">
          {authError}
        </p>
        <button className="web-primary" onClick={initialize}>
          Retry
        </button>
      </section>
    );
  if (!account)
    return (
      <>
        {cart.lines.length > 0 && <CartItems />}
        <SignIn initialProfile={profile} onSignedIn={() => void initialize()} />
      </>
    );
  return (
    <>
      <div className="web-section-heading">
        <div>
          <p className="web-eyebrow">Your basket, ready when you are</p>
          <h1>Checkout</h1>
        </div>
        <button
          className="web-link"
          disabled={busy || Boolean(attempt) || Boolean(target)}
          onClick={signOut}
        >
          Sign out
        </button>
      </div>
      {target ? (
        <>
          <label className="web-panel web-form">
            Payment receipt email
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <PaymentRecovery
            key={target.orderId ?? target.tripId}
            target={target}
            onResolved={done}
            onResume={() => void pay(target)}
          />
          {busy && <p role="status">Checking payment securely…</p>}
          {error && (
            <p className="web-error" role="alert">
              {error}
            </p>
          )}
        </>
      ) : attempt ? (
        <section className="web-panel">
          <h2>Recover your checkout</h2>
          <p>A checkout was started. Check it before creating another order.</p>
          <button className="web-primary" disabled={busy} onClick={retryAttempt}>
            {busy ? 'Checking…' : 'Recover checkout'}
          </button>
          <button className="web-link" disabled={busy} onClick={closeAttempt}>
            Close attempt and review cart
          </button>
          {error && (
            <p className="web-error" role="alert">
              {error}
            </p>
          )}
        </section>
      ) : !cart.lines.length ? (
        <div className="web-empty">
          <h2>Your cart is empty</h2>
          <Link href="/shop" className="web-primary">
            Explore products
          </Link>
        </div>
      ) : (
        <div className="web-checkout-grid">
          <div>
            <CartItems disabled={busy} />
            <AddressBook
              account={account}
              selected={address}
              onSelect={setAddress}
              disabled={busy}
            />
            <section className="web-panel">
              <h2>Coupons & offers</h2>
              <form
                className="web-inline"
                onSubmit={(event) => {
                  event.preventDefault();
                  setAppliedPromo(promo.trim());
                }}
              >
                <input
                  aria-label="Coupon code"
                  placeholder="Enter coupon code"
                  value={promo}
                  onChange={(e) => setPromo(e.target.value)}
                  maxLength={80}
                />
                <button className="web-secondary" disabled={busy || quoting}>
                  Apply
                </button>
              </form>
              {appliedPromo && (
                <button
                  className="web-link"
                  onClick={() => {
                    setAppliedPromo('');
                    setPromo('');
                  }}
                >
                  Remove coupon
                </button>
              )}
            </section>
          </div>
          <aside>
            {quote ? (
              <Bill quote={quote} />
            ) : (
              <section className="web-panel">Choose an address to get your complete bill.</section>
            )}
            <section className="web-panel web-form">
              <h2>Payment method</h2>
              {methods?.online && (
                <label className="web-radio">
                  <input
                    type="radio"
                    name="payment"
                    checked={method === 'online'}
                    onChange={() => setMethod('online')}
                  />
                  Pay online securely
                </label>
              )}
              {methods?.cod && (
                <label className="web-radio">
                  <input
                    type="radio"
                    name="payment"
                    checked={method === 'cod'}
                    onChange={() => setMethod('cod')}
                  />
                  Cash on delivery
                </label>
              )}
              {!methods && (
                <p className="web-error">
                  Payment methods could not load. Refresh this page to retry.
                </p>
              )}
              {methods && !methods.online && !methods.cod && (
                <p>Ordering is currently unavailable.</p>
              )}
              {method === 'online' && (
                <label>
                  Payment receipt email
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
              )}
              {error && (
                <p className="web-error" role="alert">
                  {error}
                </p>
              )}
              {quoting && <p role="status">Updating your bill and checking stock…</p>}
              <div className="shop-paybar">
                <button
                  className="web-primary web-pay"
                  disabled={
                    busy ||
                    quoting ||
                    !quote ||
                    !freshQuote ||
                    !eligible ||
                    !address ||
                    Boolean(quote.minimumOrder?.shortfall) ||
                    !methods?.[method] ||
                    (method === 'online' && !email.trim())
                  }
                  onClick={() => void pay()}
                >
                  {busy
                    ? 'Please wait…'
                    : method === 'cod'
                      ? 'Place COD order'
                      : 'Proceed to payment'}
                  {quote ? ` · ${money(quote.bill.total)}` : ''}
                </button>
              </div>
              <button
                className="web-link"
                disabled={busy || quoting}
                onClick={() => setRetry((n) => n + 1)}
              >
                Refresh bill & availability
              </button>
              <small>
                Online orders are confirmed after server payment verification. No card details are
                stored by this website.
              </small>
            </section>
            <section className="web-panel">
              <h2>Cancellations & refunds</h2>
              <p>{CONSUMER_POLICY.cancellation}</p>
              <p>{CONSUMER_POLICY.refund}</p>
              <Link href="/refund-policy" className="web-link">
                Read the refund policy <ChevronRightIcon size={16} className="inline align-middle" />
              </Link>
            </section>
          </aside>
        </div>
      )}
    </>
  );
}
