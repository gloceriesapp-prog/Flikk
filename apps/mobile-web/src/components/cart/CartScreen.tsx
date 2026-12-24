"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Pin } from "@/lib/pin";
import { formatRupees, type DeliveryRules } from "@/lib/pricing";
import { useCart } from "@/store/cart";
import { Icon } from "@/components/layout/Icon";
import { PageHeader } from "@/components/layout/PageHeader";
import { LocationSheet } from "@/components/location/LocationSheet";
import { Price } from "@/components/product/Price";
import { ProductImage } from "@/components/product/ProductImage";
import { LineControl } from "@/components/product/QuantityControl";
import { choiceLabel } from "@/lib/products";
import { BillDetails } from "./BillDetails";

export function CartScreen({ rules, etaMinutes, pin, signedIn }: { rules: DeliveryRules; etaMinutes: number; pin: Pin | null; signedIn: boolean }) {
  const { lines, bill } = useCart(rules);
  const area = pin?.label;
  const [sheetOpen, setSheetOpen] = useState(false);
  const router = useRouter();

  if (lines.length === 0) {
    return (
      <main className="min-h-dvh bg-surface">
        <PageHeader title="Your cart" />
        <div className="px-8 pt-20 text-center">
          <p className="text-[56px]" aria-hidden="true">🛒</p>
          <h2 className="mt-3 text-[18px] font-bold">Your cart is empty</h2>
          <p className="mt-1 text-[13px] text-ink-3">Fresh groceries from your local stores are a tap away.</p>
          <Link href="/" className="press mt-6 inline-flex h-11 items-center rounded-xl bg-action px-6 text-[14px] font-bold text-white">
            Start shopping
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-surface pb-44">
      <PageHeader title="Your cart" />

      <div className="space-y-3 p-3">
        {bill.totalSavings > 0 && (
          <p className="rounded-2xl bg-success-soft px-4 py-3 text-[13px] font-semibold text-success">
            🎉 You&apos;re saving {formatRupees(bill.totalSavings)} on this order
          </p>
        )}

        <section className="rounded-2xl bg-white p-4" aria-label="Items">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-lime-soft text-lime-deep">
              <Icon name="bolt" size={16} />
            </span>
            <div>
              <h2 className="text-[15px] font-bold">Delivery in {etaMinutes} minutes</h2>
              <p className="text-[12px] text-ink-3">
                {bill.itemCount} {bill.itemCount === 1 ? "item" : "items"}
              </p>
            </div>
          </div>

          <ul className="mt-3 divide-y divide-line">
            {lines.map(({ key, product, choice, quantity, price, mrp }) => (
              <li key={key} className="flex items-center gap-3 py-3">
                <ProductImage product={product} size={56} className="h-14 w-14 shrink-0 rounded-xl border border-tile-border" />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-[13px] leading-[17px] font-semibold">{product.name}</p>
                  <p className="text-[12px] text-ink-3">{choiceLabel(product, choice)}</p>
                  {product.storeName && <p className="truncate text-[11px] text-ink-4">from {product.storeName}</p>}
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <LineControl lineKey={key} />
                  <Price price={price * quantity} mrp={mrp * quantity} />
                </div>
              </li>
            ))}
          </ul>

          <Link href="/" className="mt-1 flex items-center justify-between border-t border-line pt-3 text-[13px]">
            <span className="text-ink-2">Missed something?</span>
            <span className="flex items-center gap-0.5 font-bold text-action">
              <Icon name="plus" size={14} strokeWidth={3} /> Add more items
            </span>
          </Link>
        </section>

        <BillDetails bill={bill} />

        <section className="rounded-2xl bg-white p-4 text-[12px] leading-[17px] text-ink-3">
          <b className="text-ink-2">Cancellation policy:</b> orders can&apos;t be cancelled once the store has packed them. If an item
          is unavailable, it is removed and you are refunded for it.
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[480px] rounded-t-2xl bg-white px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] shadow-[0_-6px_18px_rgb(16_28_16/0.08)]">
        <button type="button" onClick={() => setSheetOpen(true)} className="mb-3 flex w-full items-center gap-2 text-left">
          <Icon name="pin" size={18} className="text-lime-deep" />
          <span className="min-w-0 flex-1 truncate text-[13px]">
            {area ? (
              <>
                Delivering to <b>{area}</b>
              </>
            ) : (
              <b>Choose delivery location</b>
            )}
          </span>
          <span className="text-[13px] font-bold text-action">Change</span>
        </button>
        <button
          type="button"
          onClick={() => (!area ? setSheetOpen(true) : router.push(signedIn ? "/checkout" : "/login?next=/checkout"))}
          className="press flex h-13 w-full items-center justify-between rounded-xl bg-action px-4 text-white"
        >
          <span className="text-left">
            <span className="block text-[15px] leading-5 font-bold">{formatRupees(bill.toPay)}</span>
            <span className="block text-[11px] font-semibold opacity-80">TOTAL</span>
          </span>
          <span className="flex items-center gap-1 text-[15px] font-bold">
            {!area ? "Select location" : signedIn ? "Proceed to pay" : "Login to proceed"} <Icon name="chevronRight" size={18} strokeWidth={2.5} />
          </span>
        </button>
      </div>

      <LocationSheet open={sheetOpen} current={pin} onClose={() => setSheetOpen(false)} />
    </main>
  );
}
