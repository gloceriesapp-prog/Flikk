// Promo banners = the customer app's home-tab header images (/home/content).
// The art is transparent with white type, drawn on the tab's header colour.

export interface PromoBanner {
  key: string;
  title: string;
  imageUrl: string;
}

export interface ApiHomeTab {
  tabKey: string;
  headerImageUrl?: string | null;
  content?: { enabled?: boolean; tabTitle?: string };
}

// Same colours as the app's tab headers (homeHeaderPalette.ts).
const TAB_COLORS: Record<string, string> = {
  fresh: "#5AA63A",
  meat: "#C8102E",
  sweets: "#D9568F",
  dairy: "#D1A300",
  grocery: "#D98C0B",
  regional: "#176B5B",
  udupi: "#176B5B",
  festival: "#C8102E",
};
const FALLBACK_COLOR = "#176B5B";

// Tab title -> category name keyword, for the slide's link.
const TAB_CATEGORY: Record<string, string> = {
  fresh: "fruits",
  meat: "meat",
  dairy: "dairy",
  grocery: "rice",
};

const slug = (title: string) => title.trim().toLowerCase();

export function toBanners(tabs: ApiHomeTab[]): PromoBanner[] {
  return tabs
    .filter((t) => t.headerImageUrl && t.content?.enabled !== false && t.content?.tabTitle)
    .map((t) => ({ key: t.tabKey, title: t.content!.tabTitle!.trim(), imageUrl: t.headerImageUrl! }));
}

export function bannerColor(title: string): string {
  return TAB_COLORS[slug(title)] ?? FALLBACK_COLOR;
}

// Category page when the tab maps to one, otherwise a search for the title.
export function bannerHref(title: string, categories: { id: string; name: string }[]): string {
  const keyword = TAB_CATEGORY[slug(title)];
  const match = keyword && categories.find((c) => c.name.toLowerCase().includes(keyword));
  return match ? `/categories/${match.id}` : `/search?q=${encodeURIComponent(title)}`;
}
