"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { formatRupees, type DeliveryRules } from "@/lib/pricing";
import { useCart } from "@/store/cart";
import { Icon } from "@/components/layout/Icon";
import { ProductImage } from "@/components/product/ProductImage";

const AVATARS = 3;

// Floating cart card above the bottom nav: stacked round avatars of what's in
// the cart (+N for the rest), count, total, savings and a shortcut to the
// cart. Hidden when the cart is empty and on the cart page itself.
export function CartBar({ rules }: { rules: DeliveryRules }) {
  const pathname = usePathname();
  const { lines, bill } = useCart(rules);
  if (pathname === "/cart" || pathname === "/login" || pathname === "/checkout" || bill.itemCount === 0) return null;

  // Up to 3 round avatars; past that the third becomes a "+N" chip.
  const overflow = lines.length > AVATARS;
  const shown = lines.slice(-(overflow ? AVATARS - 1 : AVATARS)).reverse();
  const extra = lines.length - shown.length;

  return (
    <div className="rise mx-3 mb-2 flex items-center gap-3 rounded-2xl border border-line bg-white py-2 pr-2 pl-2.5 shadow-[0_6px_20px_rgb(16_28_16/0.12)]">
      <div className="flex shrink-0 -space-x-3">
        {shown.map(({ key, product }) => (
          <ProductImage key={key} product={product} size={36} className="h-9 w-9 rounded-full border-2 border-white ring-1 ring-line" />
        ))}
        {extra > 0 && (
          <span className="grid h-9 w-9 place-items-center rounded-full border-2 border-white bg-lime-soft text-[12px] font-bold ring-1 ring-line">
            +{extra}
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] leading-[19px] font-bold tracking-[-0.02em]">
          {bill.itemCount} {bill.itemCount === 1 ? "item" : "items"} · {formatRupees(bill.itemTotal)}
        </p>
        {bill.totalSavings > 0 && <p className="truncate text-[12.5px] leading-4 font-semibold text-success">{formatRupees(bill.totalSavings)} saved</p>}
      </div>
      <Link href="/cart" className="press flex h-11 shrink-0 items-center gap-0.5 rounded-xl bg-action px-3.5 text-[15px] font-bold tracking-[-0.01em] text-white">
        View cart <Icon name="chevronRight" size={16} strokeWidth={2.5} />
      </Link>
    </div>
  );
}
