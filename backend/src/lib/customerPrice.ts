// Gloceries' extra on top of the store price (migration 20261104160000).
//
// product_variants.price is the STORE price: what the store sets and is paid.
// platform_markup is a fixed rupee amount per pack, set only in admin. The
// customer pays store price + markup, never above MRP; a store price that is
// already above MRP is charged as is. Same rule as the database's
// customer_unit_price(), which checks every order line.
//
// Customers only ever see customer prices (applyCustomerPrices on every
// customer product feed) and stores only ever see store prices
// (toStorePrices / partner order mapping), so neither side learns the markup.

import { hasMeat } from './meatOrder.js';
import { flavourPriceOverride, packsFor, type FlavourPrices } from './flavourPricing.js';
import { customerUnitPrice } from '../../../packages/shared/money/index.js';

export { customerUnitPrice };

interface PricedVariant {
  id?: string; unit_type?: string; quantity?: number; option_id?: string | null; stock_quantity?: number | null;
  price: number;
  original_price: number | null;
  is_default?: boolean;
  platform_markup?: number | string | null;
}
interface PricedProduct {
  product_options?: { price_overrides?: FlavourPrices; [key: string]: unknown }[];
  price?: number;
  original_price?: number | null;
  product_variants?: PricedVariant[];
}

// A product row as a customer sees it: every pack at its customer price, the
// product's own price/MRP taken from its default pack, markup removed.
function customerProduct<T extends PricedProduct>(product: T): T {
  if (!Array.isArray(product.product_variants) && !Array.isArray(product.product_options)) return product;
  const all = product.product_variants ?? [];
  const originals = packsFor(all);
  const priced = ({ platform_markup, option_id: _option, ...variant }: PricedVariant) => ({
    ...variant,
    price: customerUnitPrice(Number(variant.price), Number(platform_markup ?? 0), variant.original_price),
  });
  const variants = originals.map(priced);
  const main = variants.find((v) => v.is_default) ?? variants[0];
  const shown = { ...product, product_variants: variants, ...(main ? { price: main.price, original_price: main.original_price } : {}) } as unknown as Record<string, unknown>;
  if (product.product_options) shown.product_options = product.product_options.map(({ price_overrides, ...option }) => {
    const available = (sold: boolean) => option.is_available === undefined ? {} : { is_available: sold && option.is_available !== false };
    const own = all.filter(variant => variant.option_id && variant.option_id === option.id);
    if (own.length) {
      // The type's own sizes. customer_prices is for app builds that only know
      // the product's sizes: those of the same weight carry the type's price,
      // and checkout sells the type's own row (resolvePack).
      const packs = own.map(priced);
      const customer_prices = Object.fromEntries(originals.flatMap(shared => {
        const same = packs.find(pack => pack.unit_type === shared.unit_type && Number(pack.quantity) === Number(shared.quantity));
        return same ? [[shared.id, { price: same.price, original_price: same.original_price ?? null }]] : [];
      }));
      const stock = own.reduce((total, pack) => total + (pack.stock_quantity ?? 0), 0);
      return { ...option, ...available(stock > 0), stock_quantity: stock, packs, customer_prices };
    }
    const customer_prices = Object.fromEntries((originals.length ? originals : [null]).map(variant => {
      const override = flavourPriceOverride(price_overrides, variant);
      const storePrice = Number(override?.price ?? variant?.price ?? product.price);
      const mrp = override?.original_price ?? variant?.original_price ?? product.original_price;
      return [variant?.id ?? 'base', { price: variant ? customerUnitPrice(storePrice, Number(variant.platform_markup ?? 0), mrp) : storePrice, original_price: mrp ?? null }];
    }));
    return { ...option, ...available(option.stock_quantity !== 0), customer_prices };
  });
  delete shown.waive_commission;
  // Strip admin/review-only fields that customer apps never read (keeps
  // responses leaner and avoids leaking pending partner edits).
  delete shown.pending_changes;
  delete shown.pending_changes_at;
  delete shown.rejection_reason;
  delete shown.submitted_by;
  return shown as T;
}

// Product rows, or rows that embed one under `products` (wishlist, festival
// section), as customers see them.
export function applyCustomerPrices<T>(rows: T): T {
  if (Array.isArray(rows)) return rows.map((row) => applyCustomerPrices(row)) as T;
  if (!rows || typeof rows !== 'object') return rows;
  const row = rows as Record<string, unknown>;
  if (row.products && typeof row.products === 'object') return { ...row, products: applyCustomerPrices(row.products) } as T;
  const product = { ...customerProduct(row as PricedProduct) } as Record<string, unknown>;
  // Not set (null) is omitted: app builds from before optional veg treat a
  // null as non-veg (red mark), while a missing field falls back to their old
  // veg default. Current builds hide the mark either way.
  if (product.is_veg === null) delete product.is_veg;
  return product as T;
}

// A store's own product rows without the markup column. Types' own sizes are
// managed in admin, so the store's size list stays the product's own.
export function withoutMarkup<T>(rows: T): T {
  if (Array.isArray(rows)) return rows.map((row) => withoutMarkup(row)) as T;
  if (!rows || typeof rows !== 'object') return rows;
  const row = rows as Record<string, unknown>;
  if (!Array.isArray(row.product_variants)) return rows;
  return { ...row, product_variants: packsFor(row.product_variants).map(({ platform_markup: _markup, option_id: _option, ...variant }) => variant) } as T;
}

interface StoreFacingOrder {
  item_total?: number;
  total?: number;
  store_item_total?: number | null;
  order_items?: { unit_price_at_order: number; store_unit_price_at_order?: number | null }[];
}

// An order as its store sees it: store prices and the store total only.
// Orders from before the markup existed have no store columns and read as is.
export function toStoreOrder<T extends object>(row: T): T {
  const order = row as StoreFacingOrder;
  const { store_item_total, ...rest } = order;
  const storeTotal = store_item_total == null ? order.item_total : Number(store_item_total);
  return {
    ...rest,
    // Stores fulfil items; Gloceries handles customer delivery/contact. Keep
    // legacy clients safe even when an older internal projection included PII.
    users: null,
    addresses: null,
    ...(order.item_total !== undefined ? { item_total: storeTotal } : {}),
    ...(order.total !== undefined ? { total: storeTotal } : {}),
    ...(order.order_items ? {
      has_meat: hasMeat(order.order_items as Parameters<typeof hasMeat>[0]),
      order_items: order.order_items.map(({ store_unit_price_at_order, ...item }) => ({
        ...item,
        unit_price_at_order: store_unit_price_at_order == null ? item.unit_price_at_order : Number(store_unit_price_at_order),
      })),
    } : {}),
  } as T;
}

// The store's amount for one order, for payout and earnings math.
export function storeItemTotal(order: { item_total: number; store_item_total?: number | null }): number {
  return Number(order.store_item_total ?? order.item_total);
}
