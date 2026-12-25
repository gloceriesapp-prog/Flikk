'use client';
// Laptop cart: a panel over the page. Items and the server's estimate, then
// sign-in if needed, then the delivery address, then /payment.
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/icons/iconly';
import { CONSUMER_POLICY } from '../../../../../../packages/home-content/consumerPolicy.js';
import { AddressBook } from '../AddressBook';
import { Bill } from '../Bill';
import { SignIn } from '../SignIn';
import { commerceApi, CommerceError } from '../api';
import { saveAddressId } from '../checkout/choices';
import { useWebCart } from '../CommerceProvider';
import { QuantityControl } from '../product/QuantityControl';
import { formatRupees } from '../product/model';
import type { Account, Onboarding } from '../types';
import { OPEN_CART } from './openCartDrawer';
import { useCartEstimate } from './useCartEstimate';
import './cartDrawer.css';

type View =
  | { name: 'cart' }
  | { name: 'login'; profile: Onboarding | null }
  | { name: 'address'; account: Account };

export function CartDrawer() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [openedOn, setOpenedOn] = useState(pathname);
  useEffect(() => {
    const show = () => {
      setOpenedOn(window.location.pathname);
      setOpen(true);
    };
    window.addEventListener(OPEN_CART, show);
    return () => window.removeEventListener(OPEN_CART, show);
  }, []);
  // Moving to another page closes it.
  if (!open || openedOn !== pathname) return null;
  return <Drawer close={() => setOpen(false)} />;
}

function Drawer({ close }: { close: () => void }) {
  const router = useRouter();
  const { lines } = useWebCart();
  const estimate = useCartEstimate();
  const [view, setView] = useState<View>({ name: 'cart' }),
    [minutes, setMinutes] = useState<number | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const panel = useRef<HTMLElement>(null);
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const items = `${count} ${count === 1 ? 'item' : 'items'}`;

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    return () => before?.focus?.();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    commerceApi<{ estimatedDeliveryMinutes: number }>('/delivery-settings', {
      signal: controller.signal,
    })
      .then((data) => setMinutes(data.estimatedDeliveryMinutes > 0 ? data.estimatedDeliveryMinutes : null))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  /** Signed in: choose the address. Otherwise: sign in first. */
  async function proceed() {
    setBusy(true);
    setError('');
    try {
      const account = await commerceApi<Account>('/auth/me');
      const profile = await commerceApi<Onboarding>('/auth/customer-onboarding');
      setView(profile.required ? { name: 'login', profile } : { name: 'address', account });
    } catch (e) {
      if (e instanceof CommerceError && e.status === 401) setView({ name: 'login', profile: null });
      else setError(e instanceof Error ? e.message : 'Could not continue. Please retry.');
    } finally {
      setBusy(false);
    }
  }
  const title =
    view.name === 'cart' ? 'My Cart' : view.name === 'login' ? 'Sign in' : 'Select delivery address';

  return (
    <div className="gl-drawer-layer" onClick={(event) => event.target === event.currentTarget && close()}>
      <aside
        ref={panel}
        className="gl-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onKeyDown={(event) => event.key === 'Escape' && close()}
      >
        <header className="gl-drawer-top">
          <button
            type="button"
            aria-label={view.name === 'cart' ? 'Close cart' : 'Back to cart'}
            onClick={() => (view.name === 'cart' ? close() : setView({ name: 'cart' }))}
          >
            <ChevronLeftIcon size={22} />
          </button>
          <h2>{title}</h2>
        </header>
        <div className="gl-drawer-body web-commerce">
          {view.name === 'login' ? (
            <SignIn initialProfile={view.profile} onSignedIn={() => void proceed()} />
          ) : view.name === 'address' ? (
            <AddressBook
              account={view.account}
              selected={null}
              autoSelect={false}
              onSelect={(address) => {
                saveAddressId(address.id);
                close();
                router.push('/payment');
              }}
            />
          ) : !lines.length ? (
            <div className="gl-drawer-empty">
              <p>Your cart is empty.</p>
              <button className="web-primary" onClick={close}>Browse products</button>
            </div>
          ) : (
            <>
              <section className="gl-drawer-card">
                <header>
                  <strong>{minutes ? `Delivery in about ${minutes} minutes` : 'Your items'}</strong>
                  <small>{items}</small>
                </header>
                {lines.map((line) => (
                  <div className="gl-drawer-line" key={line.key}>
                    <span className="gl-drawer-photo">
                      {line.image ? (
                        <Image unoptimized src={line.image} alt="" fill sizes="64px" className="object-contain" />
                      ) : (
                        line.name.slice(0, 1)
                      )}
                    </span>
                    <span className="gl-drawer-name">
                      <span>{line.name}</span>
                      <small>{line.unit}</small>
                      <b>{formatRupees(estimate.lineTotal(line))}</b>
                    </span>
                    <QuantityControl line={line} max={999} />
                  </div>
                ))}
              </section>
              {estimate.bill ? (
                <Bill quote={{ bill: estimate.bill }} />
              ) : (
                <section className="gl-drawer-card">
                  {estimate.hasPin ? (
                    <p>{estimate.error ?? 'Working out your bill…'}</p>
                  ) : (
                    <button
                      className="web-link"
                      onClick={() => {
                        // The picker belongs to the header, under this panel.
                        close();
                        window.dispatchEvent(new Event('gloceries:open-location'));
                      }}
                    >
                      Set your delivery location to see the bill
                    </button>
                  )}
                </section>
              )}
              <section className="gl-drawer-card">
                <strong>Cancellation policy</strong>
                <p>{CONSUMER_POLICY.cancellation}</p>
              </section>
            </>
          )}
        </div>
        {view.name === 'cart' && lines.length > 0 && (
          <footer className="gl-drawer-foot">
            {error && <p className="web-error" role="alert">{error}</p>}
            <button type="button" className="gl-drawer-go" disabled={busy} onClick={() => void proceed()}>
              <span>
                <strong>{estimate.bill ? formatRupees(estimate.bill.total) : items}</strong>
                <small>{estimate.bill ? 'TOTAL' : 'IN CART'}</small>
              </span>
              <b>
                {busy ? 'Please wait…' : 'Proceed'} <ChevronRightIcon size={18} />
              </b>
            </button>
          </footer>
        )}
      </aside>
    </div>
  );
}
