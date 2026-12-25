'use client';
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/icons/iconly';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { commerceApi, CommerceError } from './api';
import { SignIn } from './SignIn';
import { useWebSession } from './auth/WebSessionProvider';
import { isUnpaid } from './orderPayment';
import { money } from './Bill';
import type { Order } from './types';
export function Orders() {
  // Signing out or switching account anywhere (header, another tab) drops the
  // list: it is keyed to the account that loaded it.
  const { account, loading, error, reload } = useWebSession();
  if (loading)
    return (
      <p role="status" className="web-empty">
        Loading orders…
      </p>
    );
  if (!account && !error) return <SignIn onSignedIn={() => void reload()} />;
  return <OrderList key={account?.phone ?? 'unknown'} />;
}

function OrderList() {
  const params = useSearchParams(),
    orderId = params.get('order'),
    tripId = params.get('trip');
  const [items, setItems] = useState<Order[]>([]),
    [detail, setDetail] = useState<Order | null>(null),
    [signedIn, setSignedIn] = useState(true),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function load() {
      if (document.hidden) return;
      try {
        const [orders, record] = await Promise.all([
          commerceApi<Order[]>('/orders', { signal: controller.signal }),
          orderId || tripId
            ? commerceApi<Order>(
                `/${tripId ? 'trips' : 'orders'}/${encodeURIComponent((tripId ?? orderId)!)}`,
                { signal: controller.signal },
              )
            : Promise.resolve(null),
        ]);
        if (active) {
          setItems(orders);
          setDetail(record);
          setSignedIn(true);
          setError('');
        }
      } catch (e) {
        if (active) {
          if (e instanceof CommerceError && e.status === 401) setSignedIn(false);
          else setError(e instanceof Error ? e.message : 'Could not load your orders.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    const timer = setInterval(() => void load(), 15000);
    return () => {
      active = false;
      controller.abort();
      clearInterval(timer);
    };
  }, [orderId, tripId, retry]);
  if (!signedIn)
    return (
      <SignIn
        onSignedIn={() => {
          setSignedIn(true);
          setRetry((n) => n + 1);
        }}
      />
    );
  const readable = (status: string) =>
    status.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());
  const record = (order: Order) => {
    const pending = isUnpaid(order);
    return (
      <article className="web-panel" key={order.id}>
        <div className="web-section-heading">
          <div>
            <small>{order.order_number ?? 'Your order'}</small>
            <h2>{pending ? 'Payment pending' : readable(order.status)}</h2>
          </div>
          <strong>{money(order.total)}</strong>
        </div>
        <p>{order.stores?.name}</p>
        {pending ? (
          <Link href="/cart" className="web-link">
            Check payment status <ChevronRightIcon size={16} className="inline align-middle" />
          </Link>
        ) : order.status === 'placed' ? (
          <p>Your order has reached the store. We’ll update its progress here.</p>
        ) : null}
        {order.estimated_delivery_minutes != null &&
          !['delivered', 'cancelled', 'failed'].includes(order.status) && (
            <p>Estimated delivery: {order.estimated_delivery_minutes} minutes</p>
          )}
        {order.order_items?.map((item) => (
          <div className="web-bill-row" key={item.id}>
            <span>
              {item.quantity} × {item.products?.name ?? 'Product'} {item.unit_at_order}
            </span>
            <strong>{money(item.quantity * item.unit_price_at_order)}</strong>
          </div>
        ))}
        {order.riders && <p>Delivery partner: {order.riders.name}</p>}
        {order.refund_status && order.refund_status !== 'none' && (
          <p>Refund: {readable(order.refund_status)}</p>
        )}
        {!detail && (
          <Link className="web-link" href={`/orders?order=${order.id}`}>
            View order <ChevronRightIcon size={16} className="inline align-middle" />
          </Link>
        )}
      </article>
    );
  };
  return (
    <>
      <div className="web-section-heading">
        <div>
          <p className="web-eyebrow">Always in the loop</p>
          <h1>My orders</h1>
        </div>
        <Link className="web-primary" href="/shop">
          Keep shopping
        </Link>
      </div>
      {error && (
        <p className="web-error" role="alert">
          {error} <button onClick={() => setRetry((n) => n + 1)}>Retry</button>
        </p>
      )}
      {loading ? (
        <p role="status">Loading orders…</p>
      ) : detail ? (
        <>
          {record(detail)}
          {detail.orders?.map(record)}
          <Link href="/orders" className="web-link">
            <ChevronLeftIcon size={16} className="inline align-middle" /> All orders
          </Link>
        </>
      ) : items.length ? (
        items.map(record)
      ) : (
        <section className="web-empty">
          <h2>Your first order starts here</h2>
          <p>Explore groceries from your local stores.</p>
          <Link href="/shop" className="web-primary">
            Shop now
          </Link>
        </section>
      )}
      <section className="web-panel">
        <h2>Need a hand?</h2>
        <p>
          Contact <a href="mailto:hello@gloceries.com">hello@gloceries.com</a> or{' '}
          <a href="tel:+917975247012">7975247012</a>.
        </p>
        <Link href="/refund-policy" className="web-link">
          Cancellation & refund policy
        </Link>
      </section>
    </>
  );
}
