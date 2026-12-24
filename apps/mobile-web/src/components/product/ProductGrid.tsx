import type { Product } from "@/lib/products";
import { ProductCard } from "./ProductCard";

export function ProductGrid({ products, columns = 2, etaMinutes }: { products: Product[]; columns?: 2 | 3; etaMinutes?: number }) {
  return (
    <div className={`grid gap-y-5 ${columns === 3 ? "grid-cols-3 gap-x-2.5" : "grid-cols-2 gap-x-3"}`}>
      {products.map((product) => (
        <ProductCard key={product.id} product={product} etaMinutes={etaMinutes} />
      ))}
    </div>
  );
}
