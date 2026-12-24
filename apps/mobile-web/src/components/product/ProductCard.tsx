import type { Product } from "@/lib/products";
import { discountPercent, formatRupees } from "@/lib/pricing";
import { Icon } from "@/components/layout/Icon";
import { ProductImage } from "./ProductImage";
import { QuantityControl } from "./QuantityControl";

// Card anatomy: portrait grey tile (4:5, like the app) with the add control
// in its bottom-right corner,
// ETA chip, 2-line name, pack size, discount + dashed rule, price + MRP.
// Width comes from the parent (rail or grid), so it scales with the device.
export function ProductCard({ product, etaMinutes }: { product: Product; etaMinutes?: number }) {
  const off = discountPercent(product.price, product.mrp);
  const localName = product.localName && !product.name.toLowerCase().includes(product.localName.toLowerCase()) ? product.localName : null;

  return (
    <article className="relative flex w-full min-w-0 flex-col" aria-label={product.name}>
      <div className="relative">
        <ProductImage
          product={product}
          size={170}
          className={`aspect-[4/5] w-full rounded-[18px] border border-tile-border ${product.available ? "" : "opacity-50 grayscale"}`}
        />
        <div className="absolute right-[8%] bottom-[7%]">
          {product.available ? (
            <QuantityControl product={product} />
          ) : (
            <span className="block rounded-md bg-white/95 px-1.5 py-1 text-[10px] font-semibold text-ink-3">Out of stock</span>
          )}
        </div>
      </div>

      {etaMinutes ? (
        <span className="mt-2 flex w-fit items-center gap-0.5 rounded-l-md pl-0.5 text-[10.5px] leading-[13px] font-bold tracking-[0.01em] text-ink-4" aria-label={`Delivery in ${etaMinutes} minutes`}>
          <Icon name="clock" size={10} strokeWidth={2.5} />
          {etaMinutes} MINS
        </span>
      ) : null}
      <h3 className="mt-1 line-clamp-2 min-h-[38px] text-[15px] leading-[19px] font-semibold tracking-[-0.025em] text-ink-2">{product.name}</h3>
      {localName && <p className="truncate text-[11px] leading-[14px] text-ink-4">{localName}</p>}
      <p className="mt-1 text-[13.5px] leading-[17px] text-ink-3">{product.unit}</p>

      <div className="mt-auto pt-1.5">
        {off > 0 && (
          <div className="flex items-center gap-1">
            <span className="shrink-0 text-[12.5px] leading-4 font-bold tracking-[-0.01em] text-success">{off}% OFF</span>
            <span className="h-0 flex-1 border-t border-dashed border-success/40" aria-hidden="true" />
          </div>
        )}
        <div className="mt-0.5 flex items-baseline gap-1">
          <span className="text-[16px] leading-5 font-bold tracking-[-0.02em]">{formatRupees(product.price)}</span>
          {product.mrp > product.price && (
            <s className="text-[13.5px] leading-[17px] text-ink-4">
              <span className="sr-only">MRP </span>
              {formatRupees(product.mrp)}
            </s>
          )}
        </div>
      </div>
    </article>
  );
}
