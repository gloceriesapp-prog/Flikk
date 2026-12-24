"use client";

import { useMemo } from "react";
import { defaultChoice, lineKey, priceFor, type Choice, type Product } from "@/lib/products";
import { computeBill, type DeliveryRules } from "@/lib/pricing";
import { createPersistedStore } from "./persisted";

export const MAX_QUANTITY_PER_ITEM = 10;

// One line per product + choice (pack, flavour, cut, serving), like the
// backend's checkout line key. Each line keeps a snapshot of the product and
// its price; the backend quote re-confirms prices at checkout.
export interface CartLine {
  key: string;
  product: Product;
  choice: Choice;
  quantity: number;
  price: number;
  mrp: number;
}
type Cart = Record<string, CartLine>; // line key -> line

const isLine = (value: unknown): value is CartLine => {
  const line = value as CartLine;
  return (
    !!line &&
    typeof line.key === "string" &&
    Number.isInteger(line.quantity) &&
    line.quantity > 0 &&
    typeof line.product?.id === "string" &&
    typeof line.product.name === "string" &&
    Array.isArray(line.product.packs) &&
    Array.isArray(line.product.flavours) &&
    Array.isArray(line.product.servings) &&
    !!line.choice &&
    typeof line.choice === "object" &&
    Number.isFinite(line.price) &&
    Number.isFinite(line.mrp)
  );
};

// v3: lines keyed by choice (v2 carts, keyed by product, are dropped).
const store = createPersistedStore<Cart>("gloceries.mobile-web.cart.v3", {}, (raw) => {
  if (!raw || typeof raw !== "object") return {};
  const clean: Cart = {};
  for (const line of Object.values(raw as Record<string, unknown>)) {
    if (!isLine(line)) continue;
    const key = lineKey(line.product.id, line.choice); // never trust a stored key
    clean[key] = { ...line, key, quantity: Math.min(line.quantity, MAX_QUANTITY_PER_ITEM) };
  }
  return clean;
});

// Pure update, exported for tests: add or remove `delta` of one choice.
export function applyChange(cart: Cart, product: Product, choice: Choice, delta: number): Cart {
  const key = lineKey(product.id, choice);
  const current = cart[key];
  const quantity = Math.max(0, Math.min(MAX_QUANTITY_PER_ITEM, (current?.quantity ?? 0) + delta));
  if (delta > 0 && !product.available && !current) return cart;
  const next = { ...cart };
  if (!quantity) delete next[key];
  else if (current) next[key] = { ...current, quantity };
  else next[key] = { key, product, choice, quantity, ...priceFor(product, choice) };
  return next;
}

export const addChoice = (product: Product, choice: Choice, delta = 1) => store.set((cart) => applyChange(cart, product, choice, delta));

// Default pack, no options: the plain "+" on a card.
export const changeQuantity = (product: Product, delta: number) => addChoice(product, defaultChoice(product), delta);

export function changeLine(key: string, delta: number) {
  store.set((cart) => {
    const line = cart[key];
    return line ? applyChange(cart, line.product, line.choice, delta) : cart;
  });
}

export const useLine = (key: string) => store.use()[key];

// All lines of one product (any pack/option), newest last.
export function useProductLines(productId: string): CartLine[] {
  const cart = store.use();
  return useMemo(() => Object.values(cart).filter((line) => line.product.id === productId), [cart, productId]);
}

export function useCart(rules: DeliveryRules) {
  const cart = store.use();
  return useMemo(() => {
    const lines = Object.values(cart);
    const bill = computeBill(lines.map(({ price, mrp, quantity }) => ({ price, mrp, quantity })), rules);
    return { lines, bill };
  }, [cart, rules]);
}

export const useItemCount = () => Object.values(store.use()).reduce((sum, line) => sum + line.quantity, 0);

// After an order is placed: the backend now owns these items.
export const clearCart = () => store.set({});
