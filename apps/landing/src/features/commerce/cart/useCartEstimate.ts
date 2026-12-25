'use client';
// The cart's prices, worked out by the server for the delivery pin
// (POST /checkout/estimate). The browser never adds up what a shopper pays.
import { useEffect, useState } from 'react';
import { commerceApi } from '../api';
import { useDeliveryPin } from '../catalogue/useDeliveryPin';
import { useWebCart } from '../CommerceProvider';
import { checkoutItems, lineKey } from '../cart';
import { formatRupees } from '../product/model';
import type { CartLine, Quote } from '../types';

type Estimate = Pick<Quote, 'items' | 'bill'>;

// The header, popover and bottom bar ask for the same cart: send it once.
let last: { key: string; request: Promise<Estimate> } | null = null;
function load(key: string) {
  if (last?.key !== key) {
    const request = commerceApi<Estimate>('/checkout/estimate', { method: 'POST', body: JSON.parse(key) });
    last = { key, request };
    request.catch(() => {
      if (last?.request === request) last = null;
    });
  }
  return last.request;
}

export function useCartEstimate() {
  const { lines } = useWebCart();
  const { pin } = useDeliveryPin();
  const key = pin && lines.length ? JSON.stringify({ items: checkoutItems(lines), lat: pin.lat, lng: pin.lng }) : '';
  const [result, setResult] = useState<{ key: string; data?: Estimate; error?: string }>({ key: '' });
  useEffect(() => {
    if (!key) return;
    let active = true;
    // A short wait so tapping + several times asks once.
    const timer = setTimeout(() => {
      load(key)
        .then((data) => active && setResult({ key, data }))
        .catch((error: Error) => active && setResult({ key, error: error.message }));
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [key]);

  // Figures for an older cart are never shown.
  const current = result.key === key ? result : undefined;
  const bill = current?.data?.bill;
  const total = bill ? Number(bill.itemTotal) : null;
  const listed = bill ? Number(bill.originalItemTotal) : null;
  const was = total != null && listed != null && listed > total ? listed : null;

  /** The server's price for one line, once it has answered. */
  function lineTotal(line: CartLine): number {
    const priced = current?.data?.items.find(
      (item) => lineKey(item as Parameters<typeof lineKey>[0]) === line.key,
    );
    return Number(priced?.unit_price_at_order ?? line.price) * line.quantity;
  }

  return {
    bill: bill ?? null,
    hasPin: Boolean(pin),
    total: total == null ? null : formatRupees(total),
    was: was == null ? null : formatRupees(was),
    saved: was == null || total == null ? null : formatRupees(Math.round((was - total) * 100) / 100),
    error: current?.error ?? null,
    lineTotal,
  };
}
