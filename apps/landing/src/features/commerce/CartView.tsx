'use client';
import { ChevronRightIcon } from '@/components/icons/iconly';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { LoginDialog } from './header/LoginDialog';
import { AddressBook } from './AddressBook';
import { Bill, money } from './Bill';
import { PaymentRecovery } from './checkout/PaymentRecovery';
import { CONSUMER_POLICY } from '../../../../../packages/home-content/consumerPolicy.js';
import { CartItems } from './cart/CartItems';
import { useCartEstimate } from './cart/useCartEstimate';
import { useCheckout } from './checkout/useCheckout';
export function CartView() {
  const router = useRouter();
  const [showLogin, setShowLogin] = useState(false);
  const estimate = useCartEstimate();
  const {
    account,
    authLoading,
    authError,
    address,
    setAddress,
    quote,
    eligible,
    quoting,
    error,
    busy,
    promo,
    setPromo,
    appliedPromo,
    setAppliedPromo,
    attempt,
    target,
    setRetry,
    cart,
    done,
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
  if (!account) {
    if (!cart.lines.length) {
      return (
        <div className="web-empty">
          <h2>Your cart is empty</h2>
          <Link href="/shop" className="web-primary">
            Explore products
          </Link>
        </div>
      );
    }
    return (
      <>
        <div className="web-checkout-grid">
          <div>
            <CartItems />
          </div>
          <aside>
            <div id="bill" />
            {estimate.bill ? (
              <Bill quote={{ bill: estimate.bill }} />
            ) : (
              <section className="web-panel">
                {estimate.hasPin
                  ? estimate.error ?? 'Calculating your bill…'
                  : 'Set your delivery location to see the complete bill.'}
              </section>
            )}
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
        <div className="shop-paybar cart-paybar">
          <a href="#bill" className="cart-paybar-total">
            <strong>{estimate.bill ? money(estimate.bill.total) : '—'}</strong>
            <span>View detailed bill</span>
          </a>
          <button type="button" className="web-primary web-pay" onClick={() => setShowLogin(true)}>
            Login to Proceed
          </button>
        </div>
        {showLogin && (
          <LoginDialog
            onClose={() => {
              setShowLogin(false);
              void initialize();
            }}
          />
        )}
      </>
    );
  }
  return (
    <>
      <div className="web-section-heading">
        <span />
        <button
          className="web-link"
          disabled={busy || Boolean(attempt) || Boolean(target)}
          onClick={signOut}
        >
          Sign out
        </button>
      </div>
      {target ? (
        <PaymentRecovery
          key={target.orderId ?? target.tripId}
          target={target}
          onResolved={done}
          onResume={() => router.push('/payment')}
        />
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
            <div id="bill" />
            {quote ? (
              <Bill quote={quote} />
            ) : (
              <section className="web-panel">Choose an address to get your complete bill.</section>
            )}
            {error && (
              <p className="web-error" role="alert">
                {error}
              </p>
            )}
            {quoting && <p role="status">Updating your bill and checking stock…</p>}
            <button
              className="web-link"
              disabled={busy || quoting}
              onClick={() => setRetry((n) => n + 1)}
            >
              Refresh bill & availability
            </button>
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
      {!target && !attempt && cart.lines.length > 0 && (
        <div className="shop-paybar cart-paybar">
          <a href="#bill" className="cart-paybar-total">
            <strong>{quote ? money(quote.bill.total) : '—'}</strong>
            <span>{error ? error : 'View detailed bill'}</span>
          </a>
          <button
            className="web-primary web-pay"
            disabled={
              busy ||
              quoting ||
              !quote ||
              !freshQuote ||
              !eligible ||
              !address ||
              Boolean(quote.minimumOrder?.shortfall)
            }
            onClick={() => router.push('/payment')}
          >
            {!address
              ? 'Add an address to continue'
              : quote?.minimumOrder?.shortfall
                ? `Add ${money(quote.minimumOrder.shortfall)} more`
                : quote
                  ? `Pay ${money(quote.bill.total)}`
                  : 'Proceed to Pay'}
          </button>
        </div>
      )}
    </>
  );
}
