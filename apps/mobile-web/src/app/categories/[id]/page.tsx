import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { browseCategory, currentPin, getCategories, getDeliverySettings } from "@/lib/api";
import { Notice } from "@/components/layout/Notice";
import { PageHeader } from "@/components/layout/PageHeader";
import { ProductGrid } from "@/components/product/ProductGrid";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ after?: string }> };

const findCategory = async (id: string) => (await getCategories().catch(() => [])).find((c) => c.id === id);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = await findCategory((await params).id);
  return { title: category ? `${category.name} — Gloceries` : "Gloceries" };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const [{ id }, { after }, pin, categories, settings] = await Promise.all([
    params,
    searchParams,
    currentPin(),
    getCategories().catch(() => []),
    getDeliverySettings().catch(() => null),
  ]);
  const category = categories.find((c) => c.id === id);
  if (!category) notFound();

  const page = pin ? await browseCategory(pin, id, after).catch(() => null) : null;
  // Buyable first so customers see what they can actually order.
  const products = page ? [...page.products].sort((a, b) => Number(b.available) - Number(a.available)) : [];

  return (
    <main>
      <PageHeader title={category.name} />
      <div className="flex">
        <nav aria-label="Categories" className="no-scrollbar sticky top-[calc(var(--top-bar)+56px)] h-[calc(100dvh-var(--top-bar)-56px-var(--bottom-stack,64px))] w-[84px] shrink-0 overflow-y-auto border-r border-line bg-white">
          {categories.map((item) => {
            const active = item.id === id;
            return (
              <Link
                key={item.id}
                href={`/categories/${item.id}`}
                replace
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center gap-1 px-1 py-3 text-center ${active ? "bg-lime-soft" : ""}`}
              >
                {active && <span className="absolute top-2 right-0 bottom-2 w-1 rounded-l-full bg-lime-deep" />}
                <span className="relative h-12 w-12 overflow-hidden rounded-full bg-mist">
                  {item.image_url && <Image src={item.image_url} alt="" fill sizes="48px" className="object-contain p-1" />}
                </span>
                <span className={`line-clamp-2 text-[11px] leading-[14px] ${active ? "font-bold text-ink" : "font-medium text-ink-3"}`}>{item.name}</span>
              </Link>
            );
          })}
        </nav>
        <section className="min-w-0 flex-1 p-3" aria-label={`${category.name} products`}>
          {!pin ? (
            <Notice icon="📍" title="Set your delivery location" body="Go to Home and choose where to deliver to see what's in stock." />
          ) : !page ? (
            <Notice icon="📶" title="Couldn't load products" body="Check your connection and try again." />
          ) : products.length === 0 ? (
            <Notice icon="🧺" title="Nothing here yet" body="Stores near you don't stock this category today." />
          ) : (
            <>
              <ProductGrid products={products} etaMinutes={settings?.estimatedDeliveryMinutes} />
              {page.nextCursor && (
                <Link
                  href={`/categories/${id}?after=${encodeURIComponent(page.nextCursor)}`}
                  className="press mt-6 flex h-11 items-center justify-center rounded-xl border border-action text-[14px] font-bold text-action"
                >
                  Show more
                </Link>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
