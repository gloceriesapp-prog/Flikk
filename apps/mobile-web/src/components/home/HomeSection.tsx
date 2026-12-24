import Image from "next/image";
import Link from "next/link";
import type { HomeSection as Section } from "@/lib/api";
import type { Product } from "@/lib/products";
import { Icon } from "@/components/layout/Icon";
import { ProductGrid } from "@/components/product/ProductGrid";
import { ProductRail } from "@/components/product/ProductRail";

const GRID_PREVIEW = 9;

// Readable heading on an admin-chosen band colour when no text colour is set.
function contrastText(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "var(--color-ink)";
  const n = parseInt(m[1], 16);
  const luminance = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return luminance > 0.6 ? "var(--color-ink)" : "#fff";
}

// One admin-configured Home section: optional banner, heading and its
// hand-picked products as a horizontal rail or a 3-column grid.
export function HomeSection({ section, products, etaMinutes }: { section: Section; products: Product[]; etaMinutes: number }) {
  const layout = section.displayLayout ?? (section.key.startsWith("custom-") ? "grid" : "horizontal");
  const shown = layout === "grid" ? products.slice(0, GRID_PREVIEW) : products;
  const title = section.title ?? "Picked for you";
  const band = section.bgColor;
  const headingColor = section.textColor ?? (band ? contrastText(band) : undefined);

  return (
    <section className={band ? "mt-6 py-4" : "mt-6 py-1"} style={band ? { background: band } : undefined} aria-label={title}>
      {section.bannerImageUrl && (
        <div className="relative mx-4 mb-3 aspect-[16/7] overflow-hidden rounded-2xl bg-mist">
          <Image src={section.bannerImageUrl} alt="" fill sizes="448px" className="object-cover" />
        </div>
      )}
      <div className="flex items-end justify-between gap-3 px-4" style={headingColor ? { color: headingColor } : undefined}>
        <div className="min-w-0">
          <h2 className="text-[19px] leading-6 font-extrabold tracking-[-0.03em]">{title}</h2>
          {section.subtitle && <p className={`mt-0.5 text-[13px] ${headingColor ? "opacity-80" : "text-ink-3"}`}>{section.subtitle}</p>}
        </div>
        {section.sourceCategoryId && (
          <Link href={`/categories/${section.sourceCategoryId}`} className="flex shrink-0 items-center text-[14px] font-bold text-action">
            See All <Icon name="chevronRight" size={14} strokeWidth={2.5} />
          </Link>
        )}
      </div>
      {/* Cards sit on a white panel inside a coloured band so product text stays readable. */}
      <div className={band ? "mx-3 mt-3 rounded-2xl bg-white py-3" : "mt-3"}>
        {layout === "grid" ? (
          <div className={band ? "px-3" : "px-4"}>
            <ProductGrid products={shown} columns={3} etaMinutes={etaMinutes} />
          </div>
        ) : (
          <ProductRail products={shown} etaMinutes={etaMinutes} />
        )}
      </div>
    </section>
  );
}
