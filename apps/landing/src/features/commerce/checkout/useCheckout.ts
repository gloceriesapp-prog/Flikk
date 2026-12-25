'use client';
// Checkout state and actions: session, quote, payment, recovery. Moved out of the
// screen unchanged; the server still computes every amount.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { savedAddressId, saveAddressId, savedPromo, savePromo } from './choices';
import { choiceName, isCustom, type PayChoice, validEmail, isTestOrder, type UpiQr } from '../payment/paymentChoice';
import { commerceApi, CommerceError } from '../api';
import { useWebCart } from '../CommerceProvider';
import { checkoutItems } from '../cart';
import { SESSION_CHANGED, SESSION_EXPIRED, notifySessionChanged } from '../auth/sessionEvents';
import { readAttempt, saveAttempt, forgetAttempt, targetFor, coordinateCheckout, coordinatePayment, type Attempt } from '../checkout/attempt';
import { loadCheckout, openCardWindow, preparePayment, type PreparedPayment } from '../checkout/razorpay';
import type { Account, Address, PaymentOrder, Quote, Target, Onboarding } from '../types';

type Methods = { online: boolean; cod: boolean; key_id?: string };

// The QR is drawn on our page. Set only to fall back to Razorpay's own window.
const QR_IN_WINDOW = process.env.NEXT_PUBLIC_RAZORPAY_QR_WINDOW === '1';

export function useCheckout() {
  const cart = useWebCart(),
    router = useRouter();
  const [account, setAccount] = useState<Account | null>(null),
    [profile, setProfile] = useState<Onboarding | null>(null),
    [authLoading, setAuthLoading] = useState(true),
    [authError, setAuthError] = useState(''),
    [address, selectAddress] = useState<Address | null>(null),
    [quote, setQuote] = useState<Quote | null>(null),
    [quotedKey, setQuotedKey] = useState(''),
    [eligible, setEligible] = useState(false),
    [quoting, setQuoting] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [prepared, setPrepared] = useState<{
      name: string;
      paying: boolean;
      /** The server's amount for the order being paid. */
      amount: number;
      qr?: UpiQr | 'expired';
      /** Test keys: a stand-in code with buttons that simulate the scan. */
      test?: boolean;
    } | null>(null),
    [methods, setMethods] = useState<Methods | null>(null),
    [email, setEmail] = useState(''),
    [promo, setPromo] = useState(''),
    [appliedPromo, applyPromo] = useState(''),
    [attempt, setAttempt] = useState<Attempt | null>(null),
    [target, setTarget] = useState<Target | null>(null),
    [retry, setRetry] = useState(0);
  // The server's amount for an order already placed but not yet paid.
  const [due, setDue] = useState<{ id: string; amount: number } | null>(null);
  const lock = useRef(false);
  const waiting = useRef<{
    target: Target;
    payment?: PreparedPayment;
    /** Kept until a simulated result is chosen. */
    testOrder?: PaymentOrder;
  } | null>(null);
  const setAddress = useCallback((value: Address | null) => {
    if (value) saveAddressId(value.id);
    selectAddress(value);
  }, []);
  const setAppliedPromo = useCallback((code: string) => {
    savePromo(code);
    applyPromo(code);
  }, []);
  // /payment has no address list of its own: take the one chosen on /cart.
  const restoreAddress = useCallback(async () => {
    const list = await commerceApi<Address[]>('/addresses');
    setAddress(
      list.find((item) => item.id === savedAddressId()) ??
        list.find((item) => item.is_default) ??
        list[0] ??
        null,
    );
  }, [setAddress]);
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
    // Read after mount: storage does not exist while the page is server-rendered.
    const code = savedPromo();
    setPromo(code);
    applyPromo(code);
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
  }, [initialize, setAddress, setAppliedPromo]);
  // Asked again on refresh and when the tab is reopened: online payment can be
  // switched on or off while this page is open.
  useEffect(() => {
    const controller = new AbortController();
    const load = () =>
      commerceApi<Methods>('/payments/availability', {
        signal: controller.signal,
      })
        .then((data) => {
          setMethods(data);
        })
        .catch(() => {
          if (!controller.signal.aborted) setMethods(null);
        });
    const onFocus = () => void load();
    void load();
    window.addEventListener('focus', onFocus);
    return () => {
      controller.abort();
      window.removeEventListener('focus', onFocus);
    };
  }, [retry]);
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
  const orderPage = (paid: Target) =>
    `/orders?${paid.tripId ? 'trip' : 'order'}=${paid.tripId ?? paid.orderId}`;
  async function confirm(paid: Target, result: object) {
    const verified = await commerceApi<{ ok: boolean }>('/payments/verify', {
      method: 'POST',
      body: { ...paid, ...result },
    });
    if (!verified.ok) {
      setError('We are still confirming your payment. Do not pay again; check its status above.');
      return;
    }
    completeCart();
    router.push(orderPage(paid));
  }
  /** Runs the prepared payment to its end. Only the newest one may change the page. */
  async function run(current: { payment: PreparedPayment; target: Target }) {
    setError('');
    setPrepared((value) => value && { ...value, paying: true });
    try {
      const result = (await current.payment.start()) as {
        razorpay_signature?: string;
        razorpay_order_id?: string;
        razorpay_payment_id?: string;
      };
      // Without a signature the server still asks Razorpay what happened.
      await confirm(current.target, result.razorpay_signature ? result : {});
    } catch (e) {
      if (waiting.current === current)
        setError(e instanceof Error ? e.message : 'Payment was not completed.');
    } finally {
      if (waiting.current === current) {
        waiting.current = null;
        setPrepared(null);
      }
    }
  }
  /** Second tap: opens the bank or UPI app chosen in pay(). */
  async function openPrepared() {
    const current = waiting.current;
    if (current?.payment && !prepared?.paying) await run(current as Parameters<typeof run>[0]);
  }
  function cancelPrepared() {
    const current = waiting.current;
    waiting.current = null;
    if (prepared?.paying) current?.payment?.cancel();
    setPrepared(null);
    setError('');
  }
  /** Test keys only: pay or fail the held order as a scan would. Once per code. */
  async function testPay(outcome: 'success' | 'failure') {
    const held = waiting.current;
    if (!held?.testOrder) return;
    const order = held.testOrder;
    held.testOrder = undefined;
    setError('');
    setPrepared((value) => value && { ...value, paying: true });
    try {
      const payment = await preparePayment(
        order,
        { kind: 'upi_test', outcome },
        email.trim(),
        account?.phone ?? '',
      );
      if (waiting.current !== held) return;
      const current = { payment, target: held.target };
      waiting.current = current;
      await run(current);
    } catch (e) {
      waiting.current = null;
      setPrepared(null);
      setError(e instanceof Error ? e.message : 'The test payment could not start.');
    }
  }
  async function pay(choice: PayChoice, existing?: Target) {
    const method = choice.kind === 'cod' ? 'cod' : 'online';
    // One payment at a time: a waiting one is cancelled before another starts.
    if (lock.current || waiting.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (method === 'online' && email.trim() && !validEmail(email))
        throw new Error('Check the receipt email, or leave it empty.');
      await coordinatePayment(async () => {
        if (method === 'online') {
          if (choice.kind === 'card') await loadCheckout();
          // The receipt email is optional: saved only when the shopper typed one.
          if (email.trim())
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
        const contact = account?.phone ?? '';
        setDue({
          id: paymentTarget.orderId ?? paymentTarget.tripId ?? '',
          amount: order.amountPaise / 100,
        });
        if (choice.kind === 'upi_qr' && !QR_IN_WINDOW && isTestOrder(order)) {
          waiting.current = { target: paymentTarget, testOrder: order };
          setPrepared({
            name: choiceName(choice),
            paying: false,
            amount: order.amountPaise / 100,
            test: true,
            // Plain words, not a payment link: scanning it pays nobody.
            qr: {
              url: `GLOCERIES TEST CODE - NOT PAYABLE - ${order.providerOrderId}`,
              expiresAt: Math.min(Date.now() + 300000, Date.parse(order.expiresAt)),
            },
          });
          return;
        }
        if (isCustom(choice)) {
          const inline = !QR_IN_WINDOW && choice.kind === 'upi_qr';
          const payment = await preparePayment(
            order,
            choice,
            email.trim(),
            contact,
            inline ? (qr) => setPrepared((value) => value && { ...value, qr }) : undefined,
          );
          const current = { payment, target: paymentTarget };
          waiting.current = current;
          setPrepared({ name: choiceName(choice), paying: false, amount: order.amountPaise / 100 });
          // Nothing opens in a new window, so no second tap is needed.
          if (inline) void run(current);
          return;
        }
        const result = await openCardWindow(order, email.trim(), contact);
        if (result) await confirm(paymentTarget, result);
        else
          setError(
            'The card window was closed before the payment finished. Check the status above, then try again.',
          );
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
  async function signOut() {
    await commerceApi('/session', { method: 'DELETE' });
    notifySessionChanged();
    forgetAttempt();
    setAccount(null);
    setAddress(null);
    setQuote(null);
  }
  return {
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
    prepared,
    due: due && due.id === (target?.orderId ?? target?.tripId) ? due.amount : null,
    openPrepared,
    cancelPrepared,
    restoreAddress,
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
    testPay,
    retryAttempt,
    closeAttempt,
    signOut,
    freshQuote,
    initialize,
  };
}
