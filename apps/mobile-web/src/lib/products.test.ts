import { test } from "node:test";
import assert from "node:assert/strict";
import { choiceLabel, customerUnitPrice, defaultChoice, isChickenProduct, isChoiceComplete, lineKey, needsChoice, packLabel, priceFor, toProduct, type ApiProduct } from "./products.ts";

const base: ApiProduct = {
  id: "p1",
  store_id: "s1",
  name: "Toned Milk",
  category: "Dairy & Eggs",
  price: 30,
  original_price: 32,
  image_url: "https://images.gloceries.com/products/x.webp",
  approval_status: "approved",
  is_in_stock: true,
  stock_tracking_enabled: true,
  stock_quantity: 10,
  product_variants: [
    { id: "v-big", unit_type: "l", quantity: 1, price: 56, original_price: 60, is_default: false, stock_quantity: 5 },
    { id: "v-small", unit_type: "ml", quantity: 500, price: 28, original_price: 30, is_default: true, stock_quantity: 5 },
  ],
};

test("default variant drives price, mrp and pack label", () => {
  const p = toProduct(base);
  assert.equal(p.variantId, "v-small");
  assert.equal(p.price, 28);
  assert.equal(p.mrp, 30);
  assert.equal(p.unit, "500 ml");
  assert.equal(p.available, true);
});

test("sold-out default falls through to a stocked variant", () => {
  const p = toProduct({ ...base, product_variants: base.product_variants!.map((v) => (v.is_default ? { ...v, stock_quantity: 0 } : v)) });
  assert.equal(p.variantId, "v-big");
  assert.equal(p.unit, "1 L");
});

test("out of stock, unapproved and untracked stock are not buyable", () => {
  assert.equal(toProduct({ ...base, stock_status: "out_of_stock" }).available, false);
  assert.equal(toProduct({ ...base, approval_status: "pending" }).available, false);
  assert.equal(toProduct({ ...base, stock_tracking_enabled: false }).available, false);
  assert.equal(toProduct({ ...base, stock_quantity: 0 }).available, false);
});

test("mrp never shows below price", () => {
  assert.equal(toProduct({ ...base, product_variants: [], original_price: 10 }).mrp, 30);
});

test("pack labels trim decimals", () => {
  assert.equal(packLabel("kg", 1.5), "1.5 kg");
  assert.equal(packLabel("g", 250), "250 g");
});

test("chicken needs a cut; options and servings come through", () => {
  const chicken = toProduct({
    ...base,
    name: "Chicken curry cut",
    category: "Non Veg",
    serving_options: ["chilled", "room_temperature", "bogus"],
    product_options: [
      { id: "o2", name: "Masala", is_available: true, sort_order: 2, customer_prices: { "v-small": { price: 33, original_price: 35 } } },
      { id: "o1", name: "Plain", is_available: false, sort_order: 1 },
    ],
  });
  assert.equal(chicken.needsCut, true);
  assert.deepEqual(chicken.servings, ["chilled", "room_temperature"]);
  assert.deepEqual(chicken.flavours.map((f) => f.id), ["o1", "o2"]);
  assert.equal(needsChoice(chicken), true);
  const start = defaultChoice(chicken);
  assert.equal(start.optionId, "o2"); // first available flavour
  assert.equal(isChoiceComplete(chicken, start), false); // cut + serving missing
  const picked = { ...start, cutSize: "small" as const, serving: "chilled" as const };
  assert.equal(isChoiceComplete(chicken, picked), true);
  assert.deepEqual(priceFor(chicken, picked), { price: 33, mrp: 35, unit: "500 ml" }); // flavour price for that pack
  assert.equal(choiceLabel(chicken, picked), "500 ml · Masala · Small pieces · Chilled");
  assert.equal(isChickenProduct("Spices", "Chicken masala"), false);
});

test("simple single-pack products skip the options sheet", () => {
  const milk = toProduct({ ...base, product_variants: [base.product_variants![1]] });
  assert.equal(needsChoice(milk), false);
  assert.equal(isChoiceComplete(milk, defaultChoice(milk)), true);
  assert.equal(needsChoice(toProduct(base)), true); // two packs
});

test("line keys separate every choice", () => {
  const plain = { variantId: "v", optionId: null, cutSize: null, serving: null };
  assert.notEqual(lineKey("p", plain), lineKey("p", { ...plain, cutSize: "large" }));
  assert.equal(lineKey("p", plain), lineKey("p", { ...plain }));
});

test("raw store feeds get the pack markup, capped at MRP", () => {
  const raw = toProduct({ ...base, product_variants: [{ id: "v", unit_type: "kg", quantity: 1, price: 100, original_price: 105, is_default: true, stock_quantity: 5, platform_markup: 10 }] });
  assert.equal(raw.price, 105);
  assert.equal(customerUnitPrice(100, 10, null), 110);
  assert.equal(customerUnitPrice(100, 0, 150), 100);
});
