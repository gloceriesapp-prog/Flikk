import { currentPin, getCategories, getCategoryGroups, getHomeTabs, getDeliverySettings, getHomePicks, getPromoBanners, getSections, getServiceable, getTabInventory } from "@/lib/api";
import { HomeTabView, type TabShelf } from "@/components/home/HomeTabs";
import { CategoryTabs } from "@/components/home/CategoryTabs";
import { selectProducts, type ContentTab, type StripTab } from "@/lib/homeContent";
import { toProduct } from "@/lib/products";
import type { Pin } from "@/lib/pin";
import { bannerColor, bannerHref } from "@/lib/banners";
import { PromoCarousel } from "@/components/home/PromoCarousel";
import type { Product } from "@/lib/products";
import { CategoryGrid } from "@/components/home/CategoryGrid";
import { CategoryGroups } from "@/components/home/CategoryGroups";
import type { CategoryGroup } from "@/lib/api";
import { HomeHeader } from "@/components/home/HomeHeader";
import { HomeSection } from "@/components/home/HomeSection";
import { Notice } from "@/components/layout/Notice";

// Same composition as the app's "All" Home tab: admin-ordered sections
// (/home/sections) filled with their hand-picked products for this pin
// (/browse/home-picks), with the category grid after the first section.
// A tab's shelves: each product section filled from the nearest shops'
// stock, buyable products only; empty sections are skipped (like the app).
async function tabShelves(tab: ContentTab, pin: Pin): Promise<TabShelf[]> {
  const inventory = await getTabInventory(pin, tab.key);
  return tab.sections
    .map((section) => ({
      section,
      products: selectProducts(inventory, section.selection, Infinity).map(toProduct).filter((p) => p.available).slice(0, section.limit),
    }))
    .filter((shelf) => shelf.products.length > 0);
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const [pin, { tab: tabKey }, { tabs, strip }] = await Promise.all([
    currentPin(),
    searchParams,
    getHomeTabs().catch(() => ({ tabs: [] as ContentTab[], strip: [] as StripTab[] })),
  ]);
  const tab = tabs.find((t) => t.key === tabKey) ?? null;
  const [settings, categories, sections, serviceable, picks, banners, groups] = await Promise.all([
    getDeliverySettings().catch(() => null),
    getCategories().catch(() => []),
    getSections().catch(() => []),
    pin ? getServiceable(pin).catch(() => true) : Promise.resolve(false),
    pin && !tab ? getHomePicks(pin).catch(() => null) : Promise.resolve({} as Record<string, Product[]>),
    getPromoBanners().catch(() => []),
    tab ? Promise.resolve([] as CategoryGroup[]) : getCategoryGroups().catch(() => [] as CategoryGroup[]),
  ]);
  const slides = banners.map((b) => ({ ...b, href: bannerHref(b.title, categories), color: bannerColor(b.title) }));

  // Buyable products lead each section; a section with nothing buyable is skipped.
  const shelf = (key: string) => [...(picks?.[key] ?? [])].sort((a, b) => Number(b.available) - Number(a.available));
  const filled = sections.filter((section) => shelf(section.key).some((product) => product.available));
  const [first, ...rest] = filled;
  const eta = settings?.estimatedDeliveryMinutes ?? 25;
  // Grouped like the admin set them; the flat grid only if groups can't load.
  const grid = groups.length ? <CategoryGroups groups={groups} /> : <CategoryGrid categories={categories.filter((c) => c.show_on_home)} />;

  return (
    <main>
      <HomeHeader pin={pin} etaMinutes={eta} />
      <CategoryTabs tabs={strip} active={tab?.key ?? null} />
      {!tab && pin && serviceable && grid}
      {!tab && <PromoCarousel slides={slides} />}
      {tab && pin && serviceable ? (
        <TabContent tab={tab} pin={pin} etaMinutes={eta} />
      ) : !pin ? (
        <>
          <Notice icon="📍" title="Set your delivery location" body="We'll show what stores near you have in stock today." />
          {grid}
        </>
      ) : !serviceable ? (
        <Notice icon="🛵" title={`We don't deliver to ${pin.label} yet`} body="We're adding stores across coastal Karnataka. Try another location." />
      ) : picks === null ? (
        <Notice icon="📶" title="Couldn't load products" body="Check your connection and pull to refresh." />
      ) : (
        <>
          {first && <HomeSection section={first} products={shelf(first.key)} etaMinutes={eta} />}
          {rest.map((section) => (
            <HomeSection key={section.key} section={section} products={shelf(section.key)} etaMinutes={eta} />
          ))}
        </>
      )}
    </main>
  );
}

async function TabContent({ tab, pin, etaMinutes }: { tab: ContentTab; pin: Pin; etaMinutes: number }) {
  const shelves = await tabShelves(tab, pin).catch(() => null);
  if (shelves === null) return <Notice icon="📶" title="Couldn't load products" body="Check your connection and try again." />;
  if (shelves.length === 0) return <Notice icon="🧺" title={`No ${tab.title} near you yet`} body="Shops near you don't have these in stock today." />;
  return <HomeTabView shelves={shelves} etaMinutes={etaMinutes} />;
}
