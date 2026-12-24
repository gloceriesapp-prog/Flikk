import type { Metadata } from "next";
import { currentPin, getDeals, getDeliverySettings } from "@/lib/api";
import { discountPercent } from "@/lib/pricing";
import { Notice } from "@/components/layout/Notice";
import { PageHeader } from "@/components/layout/PageHeader";
import { ProductGrid } from "@/components/product/ProductGrid";

export const metadata: Metadata = { title: "Deals — Gloceries" };

export default async function DealsPage() {
  const pin = await currentPin();
  const [deals, settings] = await Promise.all([pin ? getDeals(pin).catch(() => null) : Promise.resolve([]), getDeliverySettings().catch(() => null)]);
  // Buyable first, then the biggest discount.
  const products = (deals ?? []).sort(
    (a, b) => Number(b.available) - Number(a.available) || discountPercent(b.price, b.mrp) - discountPercent(a.price, a.mrp),
  );

  return (
    <main>
      <PageHeader title="Deals near you" />
      {!pin ? (
        <Notice icon="📍" title="Set your delivery location" body="Go to Home and choose where to deliver to see today's deals." />
      ) : deals === null ? (
        <Notice icon="📶" title="Couldn't load deals" body="Check your connection and try again." />
      ) : products.length === 0 ? (
        <Notice icon="🏷️" title="No deals right now" body="Stores near you haven't posted offers today. Check back soon." />
      ) : (
        <section className="p-4" aria-label="Deals">
          <p className="mb-3 text-[13px] font-semibold text-ink-3">{products.length} offers from stores near {pin.label}</p>
          <ProductGrid products={products} columns={3} etaMinutes={settings?.estimatedDeliveryMinutes} />
        </section>
      )}
    </main>
  );
}
