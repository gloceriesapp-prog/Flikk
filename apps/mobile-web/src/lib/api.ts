// Server-only access to the customer API (same public, unauthenticated
// endpoints the customer app's Home uses). Never import from client code.
import { cookies } from "next/headers";
import { parsePin, PIN_COOKIE, type Pin } from "./pin";
import type { DeliveryRules } from "./pricing";
import { toBanners, type ApiHomeTab } from "./banners";
import { toProduct, type ApiProduct, type Product } from "./products";
import { toContentTabs, toStripTabs, type ApiContentRecord, type ApiHomeTabRow, type ContentTab, type StripTab } from "./homeContent";

import { API_URL, backend, isApiError } from "./backend";
import { ACCESS_COOKIE } from "./session";
import type { Leg } from "./tracking";
const REVALIDATE_SECONDS = 60;

async function get<T>(path: string, pin?: Pin | null): Promise<T> {
  const url = new URL(API_URL + path);
  if (pin) {
    url.searchParams.set("lat", String(pin.lat));
    url.searchParams.set("lng", String(pin.lng));
  }
  const res = await fetch(url, { next: { revalidate: REVALIDATE_SECONDS }, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`GET ${path} → ${res.status}`);
  return (await res.json()) as T;
}

export async function currentPin(): Promise<Pin | null> {
  return parsePin((await cookies()).get(PIN_COOKIE)?.value);
}

export interface HomeSection {
  key: string;
  title: string | null;
  subtitle: string | null;
  enabled: boolean;
  sortIndex: number;
  bgColor: string | null;
  textColor: string | null;
  bannerImageUrl: string | null;
  displayLayout: "horizontal" | "grid" | null;
  sourceCategoryId: string | null;
}

export interface Category {
  id: string;
  name: string;
  image_url: string | null;
  show_on_home: boolean;
}

export interface DeliverySettings extends DeliveryRules {
  estimatedDeliveryMinutes: number;
}

export const getCategories = () => get<Category[]>("/categories");

// Admin-titled category groups ("Fresh", "Kitchen Staples"…) for Home,
// like the app's CategorySections: only groups and categories shown on Home,
// empty groups skipped.
export interface CategoryGroup {
  id: string;
  name: string;
  categories: Category[];
}

export async function getCategoryGroups(): Promise<CategoryGroup[]> {
  const rows = await get<(CategoryGroup & { show_on_home: boolean })[]>("/category-sections");
  return rows
    .filter((g) => g.show_on_home)
    .map(({ id, name, categories }) => ({ id, name, categories: categories.filter((c) => c.show_on_home) }))
    .filter((g) => g.categories.length > 0);
}

export const getSections = async () =>
  (await get<HomeSection[]>("/home/sections")).filter((s) => s.enabled).sort((a, b) => a.sortIndex - b.sortIndex);

export async function getHomePicks(pin: Pin): Promise<Record<string, Product[]>> {
  const picks = await get<Record<string, ApiProduct[]>>("/browse/home-picks?category_sources=1", pin);
  return Object.fromEntries(Object.entries(picks).map(([key, rows]) => [key, rows.map(toProduct)]));
}

export async function getServiceable(pin: Pin): Promise<boolean> {
  return (await get<{ serviceable: boolean }>("/stores/serviceability", pin)).serviceable;
}

interface Page {
  products: ApiProduct[];
  nextCursor: string | null;
}

export async function browseCategory(pin: Pin, categoryId: string, after?: string) {
  const query = new URLSearchParams({ category: categoryId, limit: "60" });
  if (after) query.set("after", after);
  const page = await get<Page>(`/browse/category?${query}`, pin);
  return { products: page.products.map(toProduct), nextCursor: page.nextCursor };
}

export async function searchProducts(pin: Pin, q: string) {
  const page = await get<Page>(`/browse/search?${new URLSearchParams({ q, limit: "40" })}`, pin);
  return page.products.map(toProduct);
}

export async function getDeliverySettings(): Promise<DeliverySettings> {
  const s = await get<Partial<DeliverySettings>>("/delivery-settings");
  const n = (value: unknown, fallback: number) => (Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : fallback);
  return {
    flatDeliveryFee: n(s.flatDeliveryFee, 0),
    freeDeliveryEnabled: s.freeDeliveryEnabled === true,
    freeDeliveryThreshold: n(s.freeDeliveryThreshold, 0),
    handlingFee: n(s.handlingFee, 0),
    freeDeliveryHandlingFee: s.freeDeliveryHandlingFee == null ? null : n(s.freeDeliveryHandlingFee, 0),
    originalHandlingFee: s.originalHandlingFee == null ? null : n(s.originalHandlingFee, 0),
    estimatedDeliveryMinutes: n(s.estimatedDeliveryMinutes, 25),
  };
}

export async function getDeals(pin: Pin) {
  return (await get<ApiProduct[]>("/stores/products/deals", pin)).map(toProduct);
}

export async function getPromoBanners() {
  return toBanners(await get<ApiHomeTab[]>("/home/content"));
}

// ── Signed-in data (per user, never cached) ──────────────────────────────
export interface Me {
  phone: string;
  name: string | null;
  role: string;
}

export interface OrderSummary {
  id: string;
  order_number: string | number | null;
  status: string;
  total: number;
  placed_at: string;
  order_items: { quantity: number; product_name_at_order: string | null; product_image_at_order: string | null; products: { name: string; image_url: string | null } | null }[];
  stores: { name: string } | null;
  trip_id?: string | null;
  trips?: { total: number } | null;
}

async function accessToken() {
  return (await cookies()).get(ACCESS_COOKIE)?.value;
}

// Signed-in customer, or null for guests and expired sessions.
export async function getMe(): Promise<Me | null> {
  const token = await accessToken();
  if (!token) return null;
  try {
    return await backend<Me>("/auth/me", { token });
  } catch (e) {
    if (isApiError(e) && (e.status === 401 || e.status === 403)) return null;
    throw e;
  }
}

export async function getOrders(): Promise<OrderSummary[]> {
  return backend<OrderSummary[]>("/orders", { token: await accessToken() });
}

export interface Address {
  id: string;
  label: string;
  line1: string;
  landmark: string | null;
  recipient_name: string;
  latitude: number | null;
  longitude: number | null;
  is_default: boolean;
  // Set in the app; sent back unchanged when the website edits an address
  // (PATCH replaces every field).
  map_address?: string | null;
  recipient_phone?: string | null;
  delivery_instructions?: string | null;
}

export const getAddresses = async () => backend<Address[]>("/addresses", { token: await accessToken() });

export interface PaymentAvailability {
  online: boolean;
  cod: boolean;
  min_order_value: number;
  upi_intent?: boolean; // backend can issue direct UPI links (live keys)
}

export const getPaymentAvailability = () => backend<PaymentAvailability>("/payments/availability");

// ── Tracking (GET /orders/:id or /trips/:id, the same reads the app uses) ──
export interface Tracking {
  kind: "order" | "trip";
  id: string;
  legs: Leg[];
  total: number | null;
  deliveryFee: number | null;
  paymentMethod: string | null;
  address: { label?: string | null; line1?: string | null; landmark?: string | null; recipient_name?: string | null } | null;
}

type Detail = Leg & { total?: number; delivery_fee?: number; payment_method?: string; addresses?: Tracking["address"] };

// null when the order isn't this customer's (the backend answers 404).
export async function getTracking(kind: "order" | "trip", id: string): Promise<Tracking | null> {
  const token = await accessToken();
  try {
    if (kind === "order") {
      const order = await backend<Detail>(`/orders/${id}`, { token });
      return { kind, id, legs: [order], total: order.total ?? null, deliveryFee: order.delivery_fee ?? null, paymentMethod: order.payment_method ?? null, address: order.addresses ?? null };
    }
    const trip = await backend<Detail & { orders: Leg[] }>(`/trips/${id}`, { token });
    return { kind, id, legs: trip.orders ?? [], total: trip.total ?? null, deliveryFee: trip.delivery_fee ?? null, paymentMethod: trip.payment_method ?? trip.orders?.[0]?.payment_method ?? null, address: trip.addresses ?? null };
  } catch (e) {
    if (isApiError(e) && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

// ── Customer setup (name, optional email), like the app's onboarding gate ──
export interface Onboarding {
  required: boolean;
  name: string | null;
  email: string | null;
}

export const getOnboarding = async () => backend<Onboarding>("/auth/customer-onboarding", { token: await accessToken() });

// ── Home tabs (Fresh, Meat…): admin content + the nearest shops' stock ──
// Content tabs plus the category tab strip built from the admin's Home tabs.
export async function getHomeTabs(): Promise<{ tabs: ContentTab[]; strip: StripTab[] }> {
  const [records, rows] = await Promise.all([get<ApiContentRecord[]>("/home/content"), get<ApiHomeTabRow[]>("/home-tabs").catch(() => [])]);
  const tabs = toContentTabs(records);
  return { tabs, strip: toStripTabs(rows, records, tabs) };
}

const NEAREST_STORES = 5; // same as the app's Home inventory (useNearbyGroceryInventory)

// Products of the nearest shops that this tab's sections can use (the app's
// /stores/:id/home-preview feed), merged across shops.
export async function getTabInventory(pin: Pin, tabKey: string): Promise<ApiProduct[]> {
  const stores = await get<{ id: string }[]>(`/stores/nearest?limit=${NEAREST_STORES}`, pin);
  const feeds = await Promise.all(
    stores.slice(0, NEAREST_STORES).map((store) =>
      get<ApiProduct[]>(`/stores/${store.id}/home-preview?tab=${encodeURIComponent(tabKey)}`).catch(() => [] as ApiProduct[]),
    ),
  );
  return feeds.flat();
}
