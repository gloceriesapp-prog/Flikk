'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDownIcon } from '@/components/icons/iconly';
import { commerceApi } from '../api';
import type { useCheckout } from '../checkout/useCheckout';
import { lastChoice, saveLastChoice } from '../checkout/choices';
import { findUpiApps, isPhone } from '../checkout/razorpay';
import { choiceName, payKey, type PayChoice, type UpiApp } from './paymentChoice';
import { UpiQrBox } from './UpiQrBox';

interface Named { code: string; name: string }

export function PaymentOptions({
  checkout,
  ready,
  total,
}: {
  checkout: ReturnType<typeof useCheckout>;
  ready: boolean;
  total: string;
}) {
  const { methods, target, busy, prepared, pay, openPrepared, cancelPrepared } = checkout;
  const online = Boolean(methods?.online);
  const keyId = methods?.key_id ?? '';
  const [banks, setBanks] = useState<Named[]>([]),
    [wallets, setWallets] = useState<Named[]>([]),
    [apps, setApps] = useState<UpiApp[]>([]),
    [open, setOpen] = useState(''),
    [picked, setPicked] = useState(''),
    [last] = useState(lastChoice),
    // This list only renders in the browser, after the session loads.
    [desktop] = useState(() => typeof navigator !== 'undefined' && !isPhone());

  useEffect(() => {
    if (!online) return;
    const controller = new AbortController();
    const signal = controller.signal;
    commerceApi<{ banks: Named[] }>('/payments/netbanking-banks', { signal })
      .then((data) => setBanks(data.banks))
      .catch(() => {});
    commerceApi<{ wallets: Named[] }>('/payments/wallets', { signal })
      .then((data) => setWallets(data.wallets))
      .catch(() => {});
    return () => controller.abort();
  }, [online]);
  useEffect(() => {
    if (!online || !keyId) return;
    let active = true;
    void findUpiApps(keyId).then((found) => active && setApps(found));
    return () => {
      active = false;
    };
  }, [online, keyId]);

  // While a payment is being made or waited for, the rest of the list is locked.
  const locked = busy || Boolean(prepared);
  const choices: PayChoice[] = [
    ...apps.map((app) => ({ kind: 'upi' as const, app })),
    { kind: 'card' },
    ...wallets.map((w) => ({ kind: 'wallet' as const, wallet: w.code, name: w.name })),
    ...banks.map((b) => ({ kind: 'netbanking' as const, bank: b.code, name: b.name })),
  ];
  // The last method used on this browser, offered first.
  const preferred = choices.find((choice) => payKey(choice) === last);

  /** The button for a method, or how its waiting payment is going. */
  function action(choice: PayChoice) {
    if (prepared) {
      return (
        <div className="pay-action" aria-live="polite">
          <p>
            {prepared.paying
              ? `Finish the payment in ${prepared.name}. Keep this page open.`
              : 'Your order is held for you.'}
          </p>
          {!prepared.paying && (
            <button className="web-primary" onClick={() => void openPrepared()}>
              Open {prepared.name}
            </button>
          )}
          <button className="web-link" onClick={cancelPrepared}>
            Cancel and choose another method
          </button>
        </div>
      );
    }
    return (
      <div className="pay-action">
        <button
          className="web-primary"
          disabled={!ready}
          onClick={() => {
            if (choice.kind !== 'cod') saveLastChoice(payKey(choice));
            void pay(choice, target ?? undefined);
          }}
        >
          {busy
            ? 'Please wait…'
            : choice.kind === 'cod' ? 'Place order' : 'Pay'}
          {total && !busy ? ` ${total}` : ''}
        </button>
      </div>
    );
  }
  /** One method with an arrow; its contents open underneath. */
  function row(id: string, title: string, note: string, body: () => ReactNode) {
    const expanded = open === id;
    return (
      <div className="pay-row" key={id}>
        <button
          type="button"
          className="pay-expand"
          aria-expanded={expanded}
          disabled={locked && !expanded}
          onClick={() => {
            if (locked) return;
            setOpen(expanded ? '' : id);
            setPicked('');
          }}
        >
          <span>
            <strong>{title}</strong>
            {note && <small>{note}</small>}
          </span>
          <ChevronDownIcon size={18} />
        </button>
        {expanded && <div className="pay-body">{body()}</div>}
      </div>
    );
  }
  const single = (choice: PayChoice, title: string, note: string, id = payKey(choice)) =>
    row(id, title, note, () => action(choice));

  if (!methods)
    return <p className="web-error">Payment methods could not load. Refresh this page to retry.</p>;

  const wallet = wallets.find((w) => w.code === picked);
  const bank = banks.find((b) => b.code === picked);
  return (
    <>
      {online && keyId.startsWith('rzp_test_') && (
        <p className="pay-note pay-test" role="note">
          Test mode: no money moves. UPI shows a test code with buttons to simulate the result.
        </p>
      )}
      {online && preferred && (
        <>
          <h2 className="pay-title">Preferred Payment</h2>
          <section className="pay-card">
            {single(preferred, choiceName(preferred), 'Used last time', 'last')}
          </section>
        </>
      )}
      {online && (apps.length > 0 || desktop) && (
        <>
          {apps.length > 0 && <h2 className="pay-title">UPI</h2>}
          <section className={apps.length ? 'pay-card' : 'pay-card pay-first'}>
            {apps.map((app) => single({ kind: 'upi', app }, choiceName({ kind: 'upi', app }), ''))}
            {desktop &&
              row('upi_qr', 'UPI', 'Scan a QR code with your phone', () => (
                <UpiQrBox
                  checkout={checkout}
                  ready={ready}
                  onGenerate={() => void pay({ kind: 'upi_qr' }, target ?? undefined)}
                />
              ))}
          </section>
        </>
      )}
      {online && (
        <>
          <h2 className="pay-title">Credit &amp; Debit Cards</h2>
          <section className="pay-card">
            {single({ kind: 'card' }, 'Pay by card', 'Opens Razorpay’s secure card form')}
          </section>
          {(wallets.length > 0 || banks.length > 0) && (
            <>
              <h2 className="pay-title">More Payment Options</h2>
              <section className="pay-card">
                {wallets.length > 0 &&
                  row('wallets', 'Wallets', wallets.map((w) => w.name).join(', '), () => (
                    <>
                      {wallets.map((w) => (
                        <label className="pay-pick" key={w.code}>
                          {w.name}
                          <input
                            type="radio"
                            name="wallet"
                            disabled={locked}
                            checked={picked === w.code}
                            onChange={() => setPicked(w.code)}
                          />
                        </label>
                      ))}
                      {wallet && action({ kind: 'wallet', wallet: wallet.code, name: wallet.name })}
                    </>
                  ))}
                {banks.length > 0 &&
                  row('netbanking', 'Netbanking', 'Select from a list of banks', () => (
                    <>
                      <select
                        aria-label="Bank"
                        disabled={locked}
                        value={bank ? picked : ''}
                        onChange={(event) => setPicked(event.target.value)}
                      >
                        <option value="">Choose your bank</option>
                        {banks.map((b) => (
                          <option key={b.code} value={b.code}>{b.name}</option>
                        ))}
                      </select>
                      {bank && action({ kind: 'netbanking', bank: bank.code, name: bank.name })}
                    </>
                  ))}
              </section>
            </>
          )}
        </>
      )}
      {/* Cash is a way to place a new order, not to settle one already placed online. */}
      {!target && (
        <>
          <h2 className="pay-title">Pay on Delivery</h2>
          <section className="pay-card">
            {methods.cod ? (
              single({ kind: 'cod' }, 'Cash on delivery', 'Pay when your order arrives')
            ) : (
              <div className="pay-row pay-off">
                <strong>Cash on delivery</strong>
                <small>Please try another payment method</small>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
