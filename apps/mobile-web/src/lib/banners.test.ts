import assert from "node:assert/strict";
import { test } from "node:test";
import { bannerColor, bannerHref, toBanners } from "./banners.ts";

const categories = [
  { id: "c1", name: "Fruits & Veg" },
  { id: "c2", name: "Meat & Fish" },
];

test("keeps enabled tabs that have header art", () => {
  const banners = toBanners([
    { tabKey: "fresh", headerImageUrl: "a.webp", content: { enabled: true, tabTitle: "Fresh " } },
    { tabKey: "snacks", headerImageUrl: null, content: { enabled: true, tabTitle: "Snacks" } },
    { tabKey: "off", headerImageUrl: "b.webp", content: { enabled: false, tabTitle: "Off" } },
  ]);
  assert.deepEqual(banners, [{ key: "fresh", title: "Fresh", imageUrl: "a.webp" }]);
});

test("links to the matching category, else searches the title", () => {
  assert.equal(bannerHref("Fresh", categories), "/categories/c1");
  assert.equal(bannerHref("Meat", categories), "/categories/c2");
  assert.equal(bannerHref("Sweets", categories), "/search?q=Sweets");
});

test("uses the tab colour with a fallback", () => {
  assert.equal(bannerColor("Meat"), "#C8102E");
  assert.equal(bannerColor("Something new"), "#176B5B");
});
