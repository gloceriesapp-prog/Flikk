// The review rules, kept pure so they are tested on their own (review.test.ts).
//
//   Product state        Name / photos                  Packs (size, price, MRP), category
//   new (no row yet)     saved, product is 'pending'    saved
//   pending / rejected   saved; rejected -> 'pending'   saved
//   approved (live)      queued for admin Approvals     saved live, no review
//
// Queued name -> products.pending_changes.name (admin "Edits", migration 115).
// Queued photos -> pending_image_url (cover) + pending_extra_image_urls (the
// rest), admin "Photo changes". Customers keep the approved name and photos
// until admin approves. Sending the live value again withdraws a queued change.

export const MAX_PHOTOS = 5;
export const MAX_PACKS = 8;
export const UNIT_TYPES = ['g', 'kg', 'ml', 'l', 'pc'] as const;
export type UnitType = (typeof UNIT_TYPES)[number];
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

// One sellable size of a product (product_variants row). The first is the
// default pack the app shows first. `id` is set for packs that already exist.
export interface PackInput {
  id: string | null;
  quantity: number;
  unitType: UnitType;
  price: number;
  mrp: number | null;
}

export interface ProductInput {
  storeId: string;
  name: string;
  photos: string[];
  packs: PackInput[];
  categoryId: string;
  subCategoryId: string | null;
}

export interface ReviewState {
  approval_status: ApprovalStatus;
  name: string;
  image_url: string | null;
  extra_image_urls: string[] | null;
  pending_changes: Record<string, unknown> | null;
  pending_image_url: string | null;
  pending_extra_image_urls: string[] | null;
}

export function validateInput(raw: unknown, isOwnPhoto: (url: string) => boolean): ProductInput | string {
  const b = (raw ?? {}) as Record<string, unknown>;
  const name = typeof b.name === 'string' ? b.name.trim().replace(/\s+/g, ' ') : '';
  if (name.length < 2 || name.length > 120) return 'Enter a product name (2–120 characters).';
  const photos = Array.isArray(b.photos) ? b.photos : [];
  if (photos.length < 1 || photos.length > MAX_PHOTOS) return `Add between 1 and ${MAX_PHOTOS} photos.`;
  if (!photos.every((p) => typeof p === 'string' && isOwnPhoto(p))) return 'Upload photos from this site only.';
  if (new Set(photos).size !== photos.length) return 'Each photo can only be added once.';
  const rawPacks = Array.isArray(b.packs) ? b.packs : [];
  if (rawPacks.length < 1 || rawPacks.length > MAX_PACKS) return `Add between 1 and ${MAX_PACKS} quantities.`;
  const packs: PackInput[] = [];
  for (const [i, raw] of rawPacks.entries()) {
    const p = (raw ?? {}) as Record<string, unknown>;
    const n = rawPacks.length > 1 ? ` (quantity ${i + 1})` : '';
    const quantity = Number(p.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 100_000) return `Enter a valid quantity${n}.`;
    if (!UNIT_TYPES.includes(p.unitType as UnitType)) return `Choose a unit${n}.`;
    const price = Number(p.price);
    if (!Number.isFinite(price) || price <= 0 || price > 1_000_000) return `Enter a valid selling price${n}.`;
    const mrp = p.mrp === null || p.mrp === '' || p.mrp === undefined ? null : Number(p.mrp);
    if (mrp !== null && (!Number.isFinite(mrp) || mrp < price || mrp > 1_000_000)) return `MRP must be at least the selling price${n}.`;
    const id = typeof p.id === 'string' && /^[0-9a-f-]{36}$/i.test(p.id) ? p.id : null;
    packs.push({ id, quantity, unitType: p.unitType as UnitType, price: round2(price), mrp: mrp === null ? null : round2(mrp) });
  }
  if (new Set(packs.map((p) => `${p.quantity} ${p.unitType}`)).size !== packs.length) return 'Each quantity can only be added once.';
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (typeof b.storeId !== 'string' || !uuid.test(b.storeId)) return 'Choose a store.';
  if (typeof b.categoryId !== 'string' || !uuid.test(b.categoryId)) return 'Choose a category.';
  const sub = b.subCategoryId ? String(b.subCategoryId) : null;
  if (sub !== null && !uuid.test(sub)) return 'Choose a valid subcategory.';
  return {
    storeId: b.storeId, name, photos: photos as string[], packs, categoryId: b.categoryId, subCategoryId: sub,
  };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function unitLabel(quantity: number, unitType: UnitType): string {
  return `${quantity} ${unitType === 'l' ? 'L' : unitType}`;
}

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((v, i) => v === b[i]);

// What an edit writes to the products row beside the price/pack save.
// `live` = fields written straight away; `queued` = what now waits for admin.
export function planEdit(current: ReviewState, input: Pick<ProductInput, 'name' | 'photos'>) {
  const live: Record<string, unknown> = {};
  const queued: ('name' | 'photos')[] = [];
  if (current.approval_status !== 'approved') {
    live.name = input.name;
    live.image_url = input.photos[0];
    live.extra_image_urls = input.photos.slice(1);
    if (current.approval_status === 'rejected') live.approval_status = 'pending';
    return { live, queued };
  }

  const pend = { ...(current.pending_changes ?? {}) };
  if (input.name !== current.name) pend.name = input.name;
  else delete pend.name;
  if (pend.name !== undefined) queued.push('name');
  if (JSON.stringify(pend) !== JSON.stringify(current.pending_changes ?? {})) {
    live.pending_changes = Object.keys(pend).length ? pend : null;
    live.pending_changes_at = Object.keys(pend).length ? new Date().toISOString() : null;
  }

  const gallery = [current.image_url, ...(current.extra_image_urls ?? [])].filter((u): u is string => !!u);
  if (sameList(gallery, input.photos)) {
    if (current.pending_image_url || current.pending_extra_image_urls) {
      live.pending_image_url = null;
      live.pending_extra_image_urls = null;
    }
  } else {
    queued.push('photos');
    live.pending_image_url = input.photos[0];
    live.pending_extra_image_urls = input.photos.slice(1);
  }
  return { live, queued };
}
