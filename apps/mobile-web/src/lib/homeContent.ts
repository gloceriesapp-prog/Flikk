// Admin-managed Home tabs (Fresh, Meat, Udupi…) from GET /home/content, the
// same documents the app renders. Only "products" sections are shown on the
// website. Product picking mirrors packages/home-content/selection.js
// selectContentProducts (without its term-balancing order, which only
// reorders rows with several include terms).
import type { ApiProduct } from "./products";
import { allowedImage } from "./imageHosts.ts";

export interface Selection {
  mode: "manual" | "auto" | string;
  productIds: string[];
  categoryIds: string[];
  storeIds: string[];
  includeTerms: string[];
  excludeTerms: string[];
  discountedOnly: boolean;
}

export interface ContentSection {
  id: string;
  kind: string;
  enabled: boolean;
  title: string;
  subtitle?: string;
  imageUrl?: string;
  layout?: "horizontal" | "grid" | string;
  limit: number;
  selection: Selection;
}

export interface ContentTab {
  key: string;
  title: string;
  sections: ContentSection[];
}

export interface ApiContentRecord {
  tabKey: string;
  homeTabId?: string | null;
  content?: { enabled?: boolean; tabTitle?: string; sections?: ContentSection[] };
}

const list = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : []);

// Enabled tabs that have at least one enabled product section.
export function toContentTabs(records: ApiContentRecord[]): ContentTab[] {
  return records
    .filter((r) => r.content?.enabled && r.content.tabTitle)
    .map((r) => ({
      key: r.tabKey,
      title: r.content!.tabTitle!,
      sections: (r.content!.sections ?? [])
        .filter((s) => s?.enabled && s.kind === "products" && s.selection)
        .map((s) => ({
          ...s,
          imageUrl: allowedImage(s.imageUrl) ?? undefined,
          limit: Number.isFinite(Number(s.limit)) && Number(s.limit) > 0 ? Number(s.limit) : 12,
          selection: {
            mode: s.selection.mode,
            productIds: list(s.selection.productIds),
            categoryIds: list(s.selection.categoryIds),
            storeIds: list(s.selection.storeIds),
            includeTerms: list(s.selection.includeTerms),
            excludeTerms: list(s.selection.excludeTerms),
            discountedOnly: s.selection.discountedOnly === true,
          },
        })),
    }))
    .filter((t) => t.sections.length > 0);
}

export function selectProducts(products: ApiProduct[], rule: Selection, limit: number): ApiProduct[] {
  const ids = new Set(rule.productIds);
  const categories = new Set(rule.categoryIds);
  const stores = new Set(rule.storeIds);
  const found = new Map<string, ApiProduct>();
  for (const product of products) {
    const text = `${product.name} ${product.category}`.toLowerCase();
    if (rule.mode === "manual" && !ids.has(product.id)) continue;
    if (product.quick_tab_key && rule.mode !== "manual") continue;
    if (stores.size && !stores.has(product.store_id)) continue;
    if (categories.size && !product.quick_tab_key && !categories.has(product.sub_category_id ?? "")) continue;
    if (rule.includeTerms.length && !rule.includeTerms.some((term) => text.includes(term.toLowerCase()))) continue;
    if (rule.excludeTerms.some((term) => text.includes(term.toLowerCase()))) continue;
    if (rule.discountedOnly && !(Number(product.original_price) > Number(product.price))) continue;
    if (!found.has(product.id)) found.set(product.id, product);
  }
  const result = [...found.values()];
  if (rule.mode === "manual") result.sort((a, b) => rule.productIds.indexOf(a.id) - rule.productIds.indexOf(b.id));
  return result.slice(0, limit);
}

// ── Category tabs under the search bar (the app's HomeCategoryTabs) ──
// Admin Home tabs (/home-tabs) give the order, name and artwork; each is tied
// to its content by homeTabId, else by name (app: content/mergeTabs.ts).

export interface ApiHomeTabRow {
  id: string;
  name: string;
  image_url: string | null;
}

export interface StripTab {
  key: string; // content tab key, the ?tab= value
  title: string;
  imageUrl: string | null;
}

// Mirror of packages/home-content/selection.js tabKeyForName.
export function tabKeyForName(name: string): string | undefined {
  const n = name.trim().toLowerCase();
  if (["grocery", "groceries"].includes(n)) return "grocery";
  if (["fresh", "fruit & veg", "fruits & veg"].includes(n)) return "fresh";
  if (n === "regional") return "regional";
  if (["festivals", "festival", "festivalss", "christmas"].includes(n)) return "festivals";
  if (["meat", "meat & fish", "fish & meat", "meat and fish"].includes(n)) return "meat";
  return undefined;
}

// Only tabs the website can fill (an enabled tab with product sections).
export function toStripTabs(rows: ApiHomeTabRow[], records: ApiContentRecord[], tabs: ContentTab[]): StripTab[] {
  const usable = new Map(tabs.map((t) => [t.key, t]));
  const seen = new Set<string>();
  const strip: StripTab[] = [];
  for (const row of rows) {
    const record = records.find((r) => r.homeTabId === row.id) ?? records.find((r) => !r.homeTabId && r.tabKey === tabKeyForName(row.name));
    const tab = record && usable.get(record.tabKey);
    if (!tab || seen.has(tab.key)) continue;
    seen.add(tab.key);
    strip.push({ key: tab.key, title: tab.title, imageUrl: allowedImage(row.image_url) });
  }
  // Built-in content with no admin tab row still gets a tab, like the app.
  for (const tab of tabs) {
    if (!seen.has(tab.key) && !tab.key.startsWith("custom-")) strip.push({ key: tab.key, title: tab.title, imageUrl: null });
  }
  return strip;
}
