import type { Product } from "@/lib/products";
import { ProductCard } from "./ProductCard";

// ~2.6 cards visible at any phone width (35.5% of the screen), the
// partly visible third card signals the rail scrolls.
export function ProductRail({ products, etaMinutes }: { products: Product[]; etaMinutes?: number }) {
  return (
    <div className="no-scrollbar relative flex gap-3 overflow-x-auto px-4 pb-1">
      {products.map((product) => (
        <div key={product.id} className="flex w-[min(33vw,160px)] shrink-0">
          <ProductCard product={product} etaMinutes={etaMinutes} />
        </div>
      ))}
    </div>
  );
}
