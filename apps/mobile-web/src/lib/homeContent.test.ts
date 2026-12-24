import assert from "node:assert/strict";
import { test } from "node:test";
import { selectProducts, toContentTabs, toStripTabs, type Selection } from "./homeContent.ts";
import type { ApiProduct } from "./products.ts";

const p = (id: string, extra: Partial<ApiProduct> = {}): ApiProduct => ({ id, store_id: "s1", name: id, category: "Fish", price: 100, original_price: null, image_url: null, ...extra });
const rule = (extra: Partial<Selection>): Selection => ({ mode: "auto", productIds: [], categoryIds: [], storeIds: [], includeTerms: [], excludeTerms: [], discountedOnly: false, ...extra });

test("manual sections keep the admin's order and only their products", () => {
  const rows = [p("a"), p("b"), p("c")];
  assert.deepEqual(selectProducts(rows, rule({ mode: "manual", productIds: ["c", "a"] }), 10).map((x) => x.id), ["c", "a"]);
});

test("auto sections apply terms, categories, discounts and skip quick-tab items", () => {
  const rows = [
    p("pomfret fry", { sub_category_id: "sea" }),
    p("prawn", { sub_category_id: "shell", original_price: 120 }),
    p("pomfret dried", { sub_category_id: "sea" }),
    p("quick pomfret", { quick_tab_key: "meat", sub_category_id: "sea" }),
  ];
  assert.deepEqual(selectProducts(rows, rule({ includeTerms: ["pomfret"], excludeTerms: ["dried"] }), 10).map((x) => x.id), ["pomfret fry"]);
  assert.deepEqual(selectProducts(rows, rule({ categoryIds: ["shell"] }), 10).map((x) => x.id), ["prawn"]);
  assert.deepEqual(selectProducts(rows, rule({ discountedOnly: true }), 10).map((x) => x.id), ["prawn"]);
  assert.equal(selectProducts(rows, rule({}), 2).length, 2);
});

test("only enabled tabs with enabled product sections are offered", () => {
  const section = { id: "x", kind: "products", enabled: true, title: "T", limit: 6, selection: rule({ mode: "manual", productIds: ["a"] }) };
  const tabs = toContentTabs([
    { tabKey: "meat", content: { enabled: true, tabTitle: "Meat", sections: [section, { ...section, id: "y", kind: "hero" }, { ...section, id: "z", enabled: false }] } },
    { tabKey: "off", content: { enabled: false, tabTitle: "Off", sections: [section] } },
    { tabKey: "empty", content: { enabled: true, tabTitle: "Empty", sections: [] } },
  ]);
  assert.deepEqual(tabs.map((t) => [t.key, t.sections.map((s) => s.id)]), [["meat", ["x"]]]);
});

test("section images from unknown hosts are dropped (next/image would throw)", () => {
  const section = { id: "x", kind: "products", enabled: true, title: "T", limit: 6, selection: rule({}) };
  const [tab] = toContentTabs([{ tabKey: "meat", content: { enabled: true, tabTitle: "Meat", sections: [
    { ...section, id: "a", imageUrl: "https://images.gloceries.com/b.webp" },
    { ...section, id: "b", imageUrl: "https://evil.example/b.webp" },
    { ...section, id: "c", imageUrl: "http://images.gloceries.com/b.webp" },
    { ...section, id: "d", imageUrl: "not a url" },
  ] } }]);
  assert.deepEqual(tab.sections.map((s) => s.imageUrl ?? null), ["https://images.gloceries.com/b.webp", null, null, null]);
});

test("category tabs follow admin order, link by homeTabId then name, skip empty tabs", () => {
  const section = { id: "x", kind: "products", enabled: true, title: "T", limit: 6, selection: rule({}) };
  const records = [
    { tabKey: "regional", homeTabId: "t-udupi", content: { enabled: true, tabTitle: "Udupi", sections: [section] } },
    { tabKey: "festivals", homeTabId: null, content: { enabled: true, tabTitle: "festival", sections: [section] } },
    { tabKey: "custom-t-sweets", homeTabId: "t-sweets", content: { enabled: true, tabTitle: "Sweets", sections: [] } },
    { tabKey: "fresh", homeTabId: null, content: { enabled: true, tabTitle: "Fresh", sections: [section] } },
  ];
  const rows = [
    { id: "t-sweets", name: "Sweets", image_url: "https://images.gloceries.com/s.webp" },
    { id: "t-fest", name: "Festivalss", image_url: null },
    { id: "t-udupi", name: "Udupi", image_url: "https://evil.example/u.webp" },
  ];
  const strip = toStripTabs(rows, records, toContentTabs(records));
  assert.deepEqual(strip, [
    { key: "festivals", title: "festival", imageUrl: null },
    { key: "regional", title: "Udupi", imageUrl: null },
    { key: "fresh", title: "Fresh", imageUrl: null },
  ]);
});
