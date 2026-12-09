'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { commerceApi, CommerceError } from './api';
import { useWebCart } from './CommerceProvider';
import { checkoutItems } from './cart';
import { SignIn } from './SignIn';
import { SESSION_CHANGED, SESSION_EXPIRED, notifySessionChanged } from './auth/sessionEvents';
import { AddressBook } from './AddressBook';
import { Bill, money } from './Bill';
import { PaymentRecovery } from './checkout/PaymentRecovery';
import {
  readAttempt,
  saveAttempt,
  forgetAttempt,
  targetFor,
  coordinateCheckout,
  coordinatePayment,
  type Attempt,
} from './checkout/attempt';
import { loadCheckout, openCheckout } from './checkout/razorpay';
import type { Account, Address, PaymentOrder, Quote, Target, Onboarding } from './types';
import { CONSUMER_POLICY } from '../../../../../packages/home-content/consumerPolicy.js';
export function Checkout() {
  const cart = useWebCart(),
    router = useRouter();
  const [account, setAccount] = useState<Account | null>(null),
    [profile, setProfile] = useState<Onboarding | null>(null),
    [authLoading, setAuthLoading] = useState(true),
    [authError, setAuthError] = useState(''),
    [address, setAddress] = useState<Address | null>(null),
    [quote, setQuote] = useState<Quote | null>(null),
    [quotedKey, setQuotedKey] = useState(''),
    [eligible, setEligible] = useState(false),
    [quoting, setQuoting] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [method, setMethod] = useState<'online' | 'cod'>('online'),
    [methods, setMethods] = useState<{ online: boolean; cod: boolean } | null>(null),
    [email, setEmail] = useState(''),
    [promo, setPromo] = useState(''),
    [appliedPromo, setAppliedPromo] = useState(''),
    [attempt, setAttempt] = useState<Attempt | null>(null),
    [target, setTarget] = useState<Target | null>(null),
    [retry, setRetry] = useState(0);
  const lock = useRef(false);
  const signature = JSON.stringify(checkoutItems(cart.lines));
  const quoteKey = JSON.stringify([account?.phone, address?.id, signature, appliedPromo]);
  const freshQuote = quotedKey === quoteKey;
  const initialize = useCallback(async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      const user = await commerceApi<Account>('/auth/me');
      const onboarding = await commerceApi<Onboarding>('/auth/customer-onboarding');
      if (onboarding.required) {
        setProfile(onboarding);
        setAccount(null);
        return;
      }
      setProfile(null);
      setAccount(user);
      const saved = readAttempt(user.phone);
      if (saved) {
        setAttempt(saved);
        if (saved.target) setTarget(saved.target);
        else {
          const found = await commerceApi<{
            kind: 'order' | 'trip';
            result: { id: string } | null;
            abandoned?: boolean;
          } | null>(`/checkout/attempts/${saved.id}`);
          if (found?.result) {
            const recovered = targetFor(found.kind, found.result.id);
            setTarget(recovered);
            saveAttempt({ ...saved, target: recovered });
          } else if (found?.abandoned) {
            forgetAttempt();
            setAttempt(null);
          }
        }
      } else {
        const pending = await commerceApi<Target[]>('/payments/pending');
        if (pending.length) setTarget(pending[0]);
      }
    } catch (e) {
      if (!(e instanceof CommerceError && e.status === 401))
        setAuthError(e instanceof Error ? e.message : 'Could not load account.');
    } finally {
      setAuthLoading(false);
    }
  }, []);
  useEffect(() => {
    // Hydrate session state from the same-origin API.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void initialize();
    const changed = () => {
      void initialize();
    };
    const expired = () => {
      setAccount(null);
      setAddress(null);
      setQuote(null);
    };
    window.addEventListener(SESSION_CHANGED, changed);
    window.addEventListener(SESSION_EXPIRED, expired);
    return () => {
      window.removeEventListener(SESSION_CHANGED, changed);
      window.removeEventListener(SESSION_EXPIRED, expired);
    };
  }, [initialize]);
  useEffect(() => {
    const controller = new AbortController();
    commerceApi<{ online: boolean; cod: boolean }>('/payments/availability', {
      signal: controller.signal,
    })
      .then((data) => {
        setMethods(data);
        if (!data.online && data.cod) setMethod('cod');
      })
      .catch(() => setMethods(null));
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!account) return;
    const controller = new AbortController();
    commerceApi<{ email: string | null }>('/payments/contact', { signal: controller.signal })
      .then((data) => setEmail(data.email ?? ''))
      .catch(() => {});
    return () => controller.abort();
  }, [account]);
  useEffect(() => {
    if (!account || !address || !cart.lines.length || target) return;
    const controller = new AbortController();
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setQuoting(true);
    setEligible(false);
    setError('');
    const body = {
      items: JSON.parse(signature),
      address_id: address.id,
      promo_code: appliedPromo || undefined,
    };
    const pricing = commerceApi<Quote>('/checkout/quote', {
      method: 'POST',
      body,
      signal: controller.signal,
    }).then((data) => {
      if (active) {
        setQuote(data);
        setQuotedKey(quoteKey);
      }
    });
    const availability = commerceApi<{
      eligible: boolean;
      issues: { message: string }[];
      lines: { eligible: boolean; message: string | null }[];
    }>('/checkout/availability', { method: 'POST', body, signal: controller.signal }).then(
      (data) => {
        if (active) {
          setEligible(data.eligible);
          if (!data.eligible)
            setError(
              data.lines.find((line) => !line.eligible)?.message ??
                data.issues[0]?.message ??
                'Some items cannot be ordered right now.',
            );
        }
      },
    );
    Promise.all([pricing, availability])
      .catch((e) => {
        if (active) {
          setEligible(false);
          setError(e instanceof Error ? e.message : 'Could not check your cart.');
        }
      })
      .finally(() => {
        if (active) setQuoting(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [account, address, signature, appliedPromo, retry, target, cart.lines.length, quoteKey]);
  function completeCart() {
    const saved = account ? readAttempt(account.phone) : null;
    if (saved && Array.isArray(saved.input.items)) cart.consume(saved.input.items);
    forgetAttempt();
  }
  function done(paid: boolean) {
    setAttempt(null);
    if (paid) {
      completeCart();
      const id = target?.orderId ?? target?.tripId;
      router.push(`/orders${id ? `?${target?.tripId ? 'trip' : 'order'}=${id}` : ''}`);
    } else {
      forgetAttempt();
      setTarget(null);
      setQuote(null);
      setRetry((n) => n + 1);
    }
  }
  async function pay(existing?: Target) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await coordinatePayment(async () => {
        if (method === 'online' || existing) {
          if (!email.trim()) throw new Error('Add your email address for the payment receipt.');
          await loadCheckout();
          await commerceApi('/payments/contact', {
            method: 'PATCH',
            body: { email: email.trim() },
          });
        }
        let paymentTarget = existing;
        if (!paymentTarget) {
          if (
            !account ||
            !address ||
            !quote ||
            !freshQuote ||
            quoting ||
            !eligible ||
            (quote.minimumOrder && quote.minimumOrder.shortfall > 0)
          )
            throw new Error('Review your address and bill before continuing.');
          if (quote.expiresAt <= Date.now()) {
            setRetry((n) => n + 1);
            throw new Error('Your bill expired. Review the refreshed total before paying.');
          }
          const storeIds = [...new Set(quote.items.map((item) => item.store_id))];
          const kind = storeIds.length === 1 ? 'order' : 'trip';
          const active = await coordinateCheckout(async () => {
            const stored = readAttempt(account.phone);
            if (stored) {
              setAttempt(stored);
              if (
                JSON.stringify(stored.input.items) !== signature ||
                stored.input.address_id !== address.id ||
                stored.input.payment_method !== method ||
                (stored.input.promo_code ?? '') !== appliedPromo
              )
                throw new Error(
                  'Another checkout is already in progress. Recover or close it before starting a new order.',
                );
              return stored;
            }
            let active: Attempt | null = null;
            if (!active) {
              const { id } = await commerceApi<{ id: string }>('/checkout/attempt-id', {
                method: 'POST',
                body: {},
              });
              active = {
                id,
                kind,
                owner: account.phone,
                input: {
                  attempt_id: id,
                  quote_token: quote.token,
                  address_id: address.id,
                  items: checkoutItems(cart.lines),
                  payment_method: method,
                  ...(appliedPromo ? { promo_code: appliedPromo } : {}),
                  ...(kind === 'order' ? { store_id: storeIds[0] } : {}),
                },
              };
              saveAttempt(active);
              return active;
            }
            return active;
          });
          setAttempt(active);
          const created = await commerceApi<{ id: string }>(
            active.kind === 'order' ? '/orders' : '/trips',
            { method: 'POST', body: active.input },
          );
          paymentTarget = targetFor(active.kind, created.id);
          saveAttempt({ ...active, target: paymentTarget });
          setTarget(paymentTarget);
          if (active.input.payment_method === 'cod') {
            completeCart();
            router.push(`/orders?${active.kind}=${created.id}`);
            return;
          }
        }
        const order = await commerceApi<PaymentOrder>('/payments/create-order', {
          method: 'POST',
          body: { ...paymentTarget, provider: 'razorpay' },
        });
        const result = await openCheckout(order, email, account?.phone ?? '');
        if (result) {
          const verified = await commerceApi<{ ok: boolean }>('/payments/verify', {
            method: 'POST',
            body: { ...paymentTarget, ...result },
          });
          if (verified.ok) {
            completeCart();
            router.push(
              `/orders?${paymentTarget.tripId ? 'trip' : 'order'}=${paymentTarget.tripId ?? paymentTarget.orderId}`,
            );
            return;
          }
        }
      });
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Checkout could not finish. Check payment status before trying again.',
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function retryAttempt() {
    if (!attempt || busy) return;
    setBusy(true);
    setError('');
    try {
      const found = await commerceApi<{
        kind: 'order' | 'trip';
        result: { id: string } | null;
        abandoned?: boolean;
      } | null>(`/checkout/attempts/${attempt.id}`);
      if (found?.result) {
        const recovered = targetFor(found.kind, found.result.id);
        setTarget(recovered);
        saveAttempt({ ...attempt, target: recovered });
        if (attempt.input.payment_method === 'cod') {
          completeCart();
          router.push(`/orders?${found.kind}=${found.result.id}`);
        }
      } else if (found?.abandoned) {
        forgetAttempt();
        setAttempt(null);
        setRetry((n) => n + 1);
      } else {
        const result = await commerceApi<{ id: string }>(
          attempt.kind === 'order' ? '/orders' : '/trips',
          { method: 'POST', body: attempt.input },
        );
        const recovered = targetFor(attempt.kind, result.id);
        setTarget(recovered);
        saveAttempt({ ...attempt, target: recovered });
        if (attempt.input.payment_method === 'cod') {
          completeCart();
          router.push(`/orders?${attempt.kind}=${result.id}`);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not recover checkout.');
    } finally {
      setBusy(false);
    }
  }
  async function closeAttempt() {
    if (!attempt || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await commerceApi<{ kind: 'order' | 'trip'; result: { id: string } | null }>(
        `/checkout/attempts/${attempt.id}/close`,
        { method: 'POST', body: { kind: attempt.kind, input: attempt.input } },
      );
      if (result.result) {
        const recovered = targetFor(result.kind, result.result.id);
        setTarget(recovered);
        saveAttempt({ ...attempt, target: recovered });
      } else {
        forgetAttempt();
        setAttempt(null);
        setRetry((n) => n + 1);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not close checkout. Please retry.');
    } finally {
      setBusy(false);
    }
  }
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
  if (!account) return <SignIn initialProfile={profile} onSignedIn={() => void initialize()} />;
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
          onClick={async () => {
            await commerceApi('/session', { method: 'DELETE' });
            notifySessionChanged();
            forgetAttempt();
            setAccount(null);
            setAddress(null);
            setQuote(null);
          }}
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
            <AddressBook
              account={account}
              selected={address}
              onSelect={setAddress}
              disabled={busy}
            />
            <section className="web-panel">
              <h2>Your items</h2>
              {cart.lines.map((line) => (
                <div className="web-cart-line" key={line.key}>
                  <div>
                    <strong>{line.name}</strong>
                    <small>
                      {[
                        line.unit,
                        line.cut_size ? `${line.cut_size} pieces` : null,
                        line.serving?.replaceAll('_', ' '),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </div>
                  <div className="web-stepper">
                    <button
                      disabled={busy}
                      aria-label={`Remove one ${line.name}`}
                      onClick={() => cart.change(line, -1)}
                    >
                      −
                    </button>
                    <span>{line.quantity}</span>
                    <button
                      disabled={busy}
                      aria-label={`Add one ${line.name}`}
                      onClick={() => cart.change(line, 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
              <Link className="web-link" href="/shop">
                + Add more items
              </Link>
            </section>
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
            <section className="web-panel">
              <h2>Cancellations & refunds</h2>
              <p>{CONSUMER_POLICY.cancellation}</p>
              <p>{CONSUMER_POLICY.refund}</p>
              <Link href="/refund-policy" className="web-link">
                Read the refund policy →
              </Link>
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
          </aside>
        </div>
      )}
    </>
  );
}
