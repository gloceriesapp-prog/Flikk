import Image from "next/image";
import type { ContentSection } from "@/lib/homeContent";
import type { Product } from "@/lib/products";
import { ProductGrid } from "@/components/product/ProductGrid";
import { ProductRail } from "@/components/product/ProductRail";

export interface TabShelf {
  section: ContentSection;
  products: Product[];
}

// One tab: each admin product section with what nearby shops have in stock.
export function HomeTabView({ shelves, etaMinutes }: { shelves: TabShelf[]; etaMinutes: number }) {
  return (
    <>
      {shelves.map(({ section, products }) => (
        <section key={section.id} className="mt-6" aria-label={section.title}>
          {section.imageUrl && (
            <div className="relative mx-4 mb-3 aspect-[16/7] overflow-hidden rounded-2xl bg-mist">
              <Image src={section.imageUrl} alt="" fill sizes="448px" className="object-cover" />
            </div>
          )}
          <div className="mb-3 px-4">
            <h2 className="text-[19px] leading-6 font-extrabold tracking-[-0.03em]">{section.title}</h2>
            {section.subtitle && <p className="mt-0.5 text-[13px] text-ink-3">{section.subtitle}</p>}
          </div>
          {section.layout === "grid" ? (
            <div className="px-4">
              <ProductGrid products={products} columns={3} etaMinutes={etaMinutes} />
            </div>
          ) : (
            <ProductRail products={products} etaMinutes={etaMinutes} />
          )}
        </section>
      ))}
    </>
  );
}
