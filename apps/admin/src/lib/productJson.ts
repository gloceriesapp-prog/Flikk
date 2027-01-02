// The product JSON used by bulk upload (apps/catalogue) and by "Paste JSON" in
// admin's Add product. It only reads the shape; each caller checks the values.
// Values stay text so a blank one is never turned into a number.

export const DEFAULT_STOCK = 7;
export const MAX_JSON_PHOTOS = 5;

export interface JsonSize { quantity: string; unit: string; mrp: string; stock: string }
export interface JsonProduct {
  store: string;
  name: string;
  nameKn: string;
  subCategory: string;
  category: string;
  // Used by admin's Add product only.
  description: string;
  localName: string;
  ingredients: string;
  isVeg: boolean | null;
  photos: string[];
  sizes: JsonSize[];
}

export const PRICE_REFUSED = 'MRP is the selling price. Remove "price" from the file.';

const text = (value: unknown) => (value === null || value === undefined ? '' : String(value).trim());
const record = (value: unknown): Record<string, unknown> | null =>
  (value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null);

/** One object or a list of them. Throws with a message a person can act on. */
export function parseProductJson(source: string): { products: JsonProduct[]; warnings: string[] } {
  let data: unknown;
  try {
    data = JSON.parse(source.replace(/^﻿/, ''));
  } catch {
    throw new Error('This is not valid JSON.');
  }
  const list = Array.isArray(data) ? data : [data];
  if (!list.length) throw new Error('The file has no products.');
  let categoryGiven = false;
  const products = list.map((raw, index): JsonProduct => {
    const item = record(raw);
    if (!item) throw new Error(`Product ${index + 1} is not an object.`);
    const sizes = Array.isArray(item.sizes) && item.sizes.length ? item.sizes : [{}];
    if ('price' in item) throw new Error(PRICE_REFUSED);
    categoryGiven ||= 'category' in item;
    const photos = typeof item.photos === 'string' ? item.photos.split('|') : Array.isArray(item.photos) ? item.photos : [];
    return {
      store: text(item.store), name: text(item.name), nameKn: text(item.name_kn), subCategory: text(item.sub_category), category: text(item.category),
      description: text(item.description), localName: text(item.local_name), ingredients: text(item.ingredients),
      isVeg: typeof item.veg === 'boolean' ? item.veg : null,
      photos: photos.map(text).filter(Boolean),
      sizes: sizes.map((rawSize): JsonSize => {
        const size = record(rawSize);
        if (!size) throw new Error(`Product ${index + 1} has a size that is not an object.`);
        if ('price' in size) throw new Error(PRICE_REFUSED);
        return { quantity: text(size.quantity), unit: text(size.unit), mrp: text(size.mrp), stock: text(size.stock) };
      }),
    };
  });
  return { products, warnings: categoryGiven ? ['"category" is ignored: it comes from sub_category.'] : [] };
}

export interface PastedVariant {
  unitType: 'g' | 'kg' | 'ml' | 'l' | 'pc';
  quantity: number;
  price: 0; // no store price: the size sells at its MRP
  originalPrice?: number;
  stockQuantity: number;
  stockDefaulted?: true;
}
export interface PastedProduct {
  name: string;
  nameKn: string;
  subCategory: string;
  // Only checked against the sub-category's own category.
  category: string;
  photos: string[]; // file names, cover first
  store: string;
  description: string;
  localName: string;
  ingredients: string;
  isVeg: boolean | null;
  variants: PastedVariant[];
  notes: string[];
}

const UNITS = ['g', 'kg', 'ml', 'l', 'pc'] as const;

export const PHOTO_NOTE = 'Now add the photos';

/** One pasted product, ready for the Add product form. MRP is never filled in. */
export function pasteProduct(source: string): PastedProduct {
  const { products } = parseProductJson(source);
  if (products.length !== 1) throw new Error('Paste one product at a time.');
  const [product] = products;
  const notes: string[] = [];
  if (product.sizes.length > 8) throw new Error('A product can have at most 8 sizes.');
  const variants = product.sizes.map((size, i): PastedVariant => {
    const label = `Size ${i + 1}`;
    const unitType = UNITS.find((u) => u === size.unit.toLowerCase());
    if (!unitType) throw new Error(`${label}: unit must be g, kg, ml, l or pc.`);
    const quantity = Number(size.quantity);
    if (!(quantity > 0)) throw new Error(`${label}: enter a quantity.`);
    const mrp = /^\d{1,7}(\.\d{1,2})?$/.test(size.mrp) && Number(size.mrp) > 0 ? Number(size.mrp) : undefined;
    if (mrp === undefined) notes.push(`${label}: enter the MRP.`);
    if (size.stock && !/^\d{1,6}$/.test(size.stock)) throw new Error(`${label}: stock must be a whole number, 0 or more.`);
    return {
      unitType, quantity, price: 0, ...(mrp === undefined ? {} : { originalPrice: mrp }),
      ...(size.stock ? { stockQuantity: Number(size.stock) } : { stockQuantity: DEFAULT_STOCK, stockDefaulted: true as const }),
    };
  });
  if (variants.some((v) => v.stockDefaulted)) notes.push(`Stock was missing: ${DEFAULT_STOCK} is filled in. Check it.`);
  if (product.photos.length) notes.push(PHOTO_NOTE);
  const kannada = /[ಀ-೿]/.test(product.nameKn);
  if (product.nameKn && !kannada) notes.push('name_kn is not in Kannada script, so it was left out.');
  return { name: product.name, nameKn: kannada ? product.nameKn : '', subCategory: product.subCategory, category: product.category, photos: product.photos, store: product.store,
    description: product.description, localName: product.localName, ingredients: product.ingredients, isVeg: product.isVeg, variants, notes };
}
