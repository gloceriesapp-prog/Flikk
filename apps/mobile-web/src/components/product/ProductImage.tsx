import Image from "next/image";
import type { Product } from "@/lib/products";

// Product photo on the same soft grey tile the app uses (#FAFAFA).
export function ProductImage({ product, size, className = "" }: { product: Product; size: number; className?: string }) {
  return (
    <div className={`relative overflow-hidden bg-tile ${className}`}>
      {product.imageUrl ? (
        <Image src={product.imageUrl} alt="" fill sizes={`${size}px`} className="object-contain p-[8%]" />
      ) : (
        <span className="absolute inset-0 grid place-items-center text-[11px] font-semibold text-ink-4">No photo</span>
      )}
    </div>
  );
}
