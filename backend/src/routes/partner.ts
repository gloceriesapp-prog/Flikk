import { attachPartnerOrderStream } from '../partner/orderStream.js';
import { cataloguePage, readCatalogue } from '../partner/catalogReads.js';
import { storeItemTotal, toStoreOrder, withoutMarkup } from '../lib/customerPrice.js';
import { PARTNER_ORDER_SELECT, ACTIVE_PARTNER_FILTER, readPartnerQueueDigest, actionablePartnerOrders, partnerOrderError } from '../partner/orders.js';
import { validateStoreFields } from '../stores/validation.js';
import { requireStoreAccess } from '../stores/access.js';
import { storePublicImage } from '../media/publicImages.js';
import { readPrivateDocument } from '../media/privateDocuments.js';
import { readPage, cursorFilter, sendPage } from '../lib/cursorPagination.js';
// Source: specs/02-partner-app/api.md — every query scoped to the caller's own store,
// never trusting a store_id from the request body.
//
// A product a store owner adds/edits here lands with products.approval_status
// = 'pending' (POST /products below) — it's real, scoped to their own
// store, visible in their own GET /products, but every customer-facing
// feed (routes/stores.ts, routes/categories.ts) filters to 'approved' only,
// so it stays invisible to shoppers until a founder approves it from
// admin. This is the same "store owner writes, admin approval gates
// visibility" shape as store onboarding itself (storeOnboarding.ts).
// Edits go through the same gate (save_catalogue_product, migration 115):
// a rejected product the owner edits goes back to 'pending', and a new
// name or any pack price change on a LIVE product is held in
// products.pending_changes for admin review while customers keep seeing the
// approved name/prices. Stock counts and other fields still apply live.
import { Router } from 'express';
import { supabase } from '../db/supabase.js';
import { saveCatalogueProduct } from '../db/productVariants.js';
import { AppError, asValidationError } from '../lib/errors.js';
import {
  resolveEditImage,
  toProductPatchRow,
  toProductRow,
  toVariantPayload,
  validateProductInput,
  validateProductPatch,
  type ProductInput,
} from '../lib/products.js';
import { requireActivePartner, requireApproved, requireAuth, requireRole, type AuthedRequest } from '../middleware/auth.js';
import { payoutAccountBudget, readPayoutAccount, writePayoutAccount } from '../lib/payoutAccount.js';
import { validatePartnerUpi } from '../payouts/upiValidation.js';
import { decodeImage, toWebp } from '../utils/image.js';
import { round2 } from '../lib/pricing.js';
import { getStoreCommissionCard } from '../lib/commission.js';
import { reverseGeocode } from '../lib/reverseGeocode.js';
import { isValidFssaiFormat, isValidPanFormat } from '../lib/documentValidation.js';
import { assertFssaiForCategory, assertStoreCategory, DRUG_LICENSE_CATEGORIES } from '../lib/storeCategories.js';
import { PROFILE_CHANGE_SELECT, reviewedChanges, type ReviewedChanges } from '../lib/storeProfileReview.js';

export const partnerRouter = Router();
partnerRouter.use(requireAuth, requireRole('store_owner'), requireApproved, requireActivePartner);

async function ownStoreId(userId: string): Promise<string> {
  return (await requireStoreAccess(userId)).storeId;
}

// Managers can run the shop, but never edit its legal identity or payout destination.
partnerRouter.use(async (req: AuthedRequest, _res, next) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const access = await requireStoreAccess(req.user!.id);
      if (access.role !== 'owner' && (req.path.startsWith('/payout-account') || req.path === '/store-document-photo' || (req.path === '/store' && Object.keys(req.body ?? {}).some(key => key !== 'is_active')))) {
        throw new AppError(403, 'OWNER_REQUIRED', 'Only the store owner can change these details.');
      }
    }
    next();
  } catch (error) { next(error); }
});

// The real, verified account phone (users.phone, set at OTP verify time)
// — never stores.phone, which is a separate unset column meant for a
// storefront contact number that nothing here ever populates. Settings'
// own "Phone number" row was reading that always-null column, which is
// why it never showed anything real.
async function ownerPhone(userId: string): Promise<string | null> {
  const { data } = await supabase.from('users').select('phone').eq('id', userId).single();
  return data?.phone ?? null;
}

// Never sends the real bank account number to the client, even though
// it's kept in full in the DB (needed to actually run a payout later) —
// last-4-visible masking, same convention payment providers' own API responses
// already use for account numbers.
function maskAccountNumber(full: string | null): string | null {
  if (!full) return null;
  return `XXXXXXXX${full.slice(-4)}`;
}

// A stored store-documents object PATH -> an absolute URL the partner app
// fetches the decrypted bytes through (GET /partner/documents/:id below).
// Owner KYC photos are stored ENCRYPTED (ciphertext, `.enc` object), so a
// Supabase signed URL can't read them — the bytes go through
// readPrivateDocument, which downloads and decrypts. Resolves the path to its
// newest ready media_assets row owned by this user; null path or no such asset
// -> null so the app renders a placeholder. Mirrors rider's resolveRiderDocUrl.
async function resolveStoreDocUrl(path: string | null, userId: string): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await supabase
    .from('media_assets')
    .select('id')
    .eq('object_key', path)
    .eq('uploaded_by', userId)
    .eq('bucket', 'store-documents')
    .eq('status', 'ready')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  // Keep authenticated document reads on the same API as the profile request.
  return `/partner/documents/${data.id}`;
}

async function storeDocumentPhotos(data: Record<string, unknown>, userId: string, role: string) {
  const [profilePhotoUrl, aadhaarPhotoUrl, storePhotoUrl] = role === 'owner'
    ? await Promise.all([
        resolveStoreDocUrl(data.profile_photo_path as string | null, userId),
        resolveStoreDocUrl(data.aadhaar_photo_path as string | null, userId),
        resolveStoreDocUrl(data.store_doc_path as string | null, userId),
      ])
    : [null, null, null];
  return { profilePhotoUrl, aadhaarPhotoUrl, storePhotoUrl };
}

const STORE_SELECT =
  'id, name, category, is_active, admin_suspended, suspended_reason, suspended_at, district, address_line, manual_address, lat, lng, photo_url, open_time, close_time, availability_override, availability_override_until, availability_next_change_at, avg_prep_minutes, payout_method, payout_upi_id, payout_upi_verified_name, payout_bank_name, payout_bank_account_number, payout_bank_ifsc, owner_name, gst_number, shop_establishment_number, fssai_number, pan_number, drug_license_number, profile_photo_path, aadhaar_photo_path, store_doc_path';

// Business documents are write-once from the owner's side — real, not
// just a disabled input client-side (a raw PATCH call could otherwise
// still slip a change through). Once a document field holds a real
// value, only the exact same value is accepted again (a no-op re-save);
// a genuinely different value 400s. An empty field stays settable for
// the first time — this only locks a value that's already there.
function assertNotLocked(field: string, current: string | null, incoming: unknown, normalize: (v: string) => string = (v) => v.trim()) {
  if (incoming === undefined || typeof current !== 'string' || current.trim().length === 0) return;
  const incomingValue = typeof incoming === 'string' ? normalize(incoming) : '';
  if (incomingValue !== current.trim()) {
    throw new AppError(400, 'DOCUMENT_LOCKED', `${field} is already on file and can't be changed here.`);
  }
}

function storeSuspendedError(reason: string | null): AppError {
  return new AppError(
    409,
    'STORE_SUSPENDED',
    reason ? `Suspended by Gloceries: ${reason}. Contact Gloceries support to reopen.` : 'Suspended by Gloceries. Contact Gloceries support to reopen.',
  );
}

interface ProfileChange { id: string; status: string; changes: Record<string, unknown>; review_reason: string | null; created_at: string; reviewed_at: string | null }

async function pendingProfileChange(storeId: string): Promise<ProfileChange | null> {
  const { data, error } = await supabase.from('store_profile_change_requests').select(PROFILE_CHANGE_SELECT)
    .eq('store_id', storeId).eq('status', 'pending').maybeSingle();
  if (error) throw error;
  return (data as ProfileChange | null) ?? null;
}

// The newest pending/approved/rejected request, so the apps can show
// "pending review" or why the last change was not approved. Null before
// migration 114 is applied.
async function latestProfileChange(storeId: string): Promise<ProfileChange | null> {
  const { data, error } = await supabase.from('store_profile_change_requests').select(PROFILE_CHANGE_SELECT)
    .eq('store_id', storeId).neq('status', 'superseded').order('created_at', { ascending: false }).limit(1);
  if (error) return null;
  return ((data as ProfileChange[] | null) ?? [])[0] ?? null;
}

function toStoreResponse(data: Record<string, unknown>, phone: string | null, profileChange: ProfileChange | null = null) {
  // Raw KYC object paths never leave the server — GET /store resolves them to
  // decrypt-proxy URLs (profilePhotoUrl/aadhaarPhotoUrl/storePhotoUrl) instead.
  const { payout_bank_account_number, profile_photo_path, aadhaar_photo_path, store_doc_path, ...rest } = data;
  void profile_photo_path; void aadhaar_photo_path; void store_doc_path;
  return {
    ...rest,
    payout_bank_account_number: maskAccountNumber(payout_bank_account_number as string | null),
    phone,
    pending_change: profileChange?.status === 'pending' ? profileChange : null,
    last_change_review: profileChange && profileChange.status !== 'pending' ? profileChange : null,
  };
}

partnerRouter.get('/store', async (req: AuthedRequest, res, next) => {
  try {
    const access = await requireStoreAccess(req.user!.id);
    const { data, error } = await supabase.from('stores').select(STORE_SELECT).eq('id', access.storeId).single();
    if (error || !data) throw new AppError(404, 'STORE_NOT_FOUND', 'No store for this owner.');

    // Real backfill, not a fake fallback — a store that was pinned
    // (lat/lng real, captured during onboarding's LocationPinScreen) but
    // has no address_line yet (approved before that column existed, or
    // the draft->store copy predates it) gets a genuine one computed here
    // from its own real coordinates via the same accurate Google
    // Geocoding lookup /location/reverse-geocode already uses — this was
    // the actual bug behind "Located at" showing only the coarse district
    // ("Kapu") instead of a real street-level address. Persisted back
    // onto the row so this only ever runs once per store, not on every
    // single GET /store call.
    if (!data.address_line && data.lat != null && data.lng != null) {
      const geocoded = await reverseGeocode(data.lat, data.lng);
      if (geocoded.addressLabel) {
        data.address_line = geocoded.addressLabel;
        await supabase.from('stores').update({ address_line: geocoded.addressLabel }).eq('id', data.id);
      }
    }

    const response = toStoreResponse(data, await ownerPhone(req.user!.id), access.role === 'owner' ? await latestProfileChange(data.id) : null);
    if (access.role !== 'owner') {
      for (const key of Object.keys(response)) if (key.startsWith('payout_') || ['pan_number', 'gst_number', 'fssai_number', 'shop_establishment_number', 'drug_license_number'].includes(key)) delete (response as Record<string, unknown>)[key];
    }
    res.json({ ...response, ...await storeDocumentPhotos(data, req.user!.id, access.role), access_role: access.role });
  } catch (err) {
    next(err);
  }
});

partnerRouter.patch('/store/availability', async (req: AuthedRequest, res, next) => {
  try {
    const mode = req.body?.mode;
    if (!['auto', 'open', 'closed'].includes(mode)) throw new AppError(400, 'INVALID_AVAILABILITY', 'Choose automatic hours, open or closed.');
    const access = await requireStoreAccess(req.user!.id);
    const { error } = await supabase.rpc('partner_set_store_availability', {
      p_store: access.storeId, p_user: req.user!.id, p_open: mode === 'auto' ? null : mode === 'open',
    });
    if (error?.code === 'P0409') throw storeSuspendedError(null);
    if (error?.code === 'P0403') throw new AppError(403, 'STORE_ACCESS_REQUIRED', 'You cannot change this store.');
    if (error) throw new AppError(503, 'STORE_AVAILABILITY_UNAVAILABLE', 'Could not update store availability. Please retry.');
    const { data, error: readError } = await supabase.from('stores').select(STORE_SELECT).eq('id', access.storeId).single();
    if (readError || !data) throw new AppError(503, 'STORE_AVAILABILITY_UNAVAILABLE', 'Availability was saved. Refresh to see the latest status.');
    const response = toStoreResponse(data as Record<string, unknown>, await ownerPhone(req.user!.id), access.role === 'owner' ? await latestProfileChange(access.storeId) : null);
    if (access.role !== 'owner') {
      for (const key of Object.keys(response)) if (key.startsWith('payout_') || ['pan_number', 'gst_number', 'fssai_number', 'shop_establishment_number', 'drug_license_number'].includes(key)) delete (response as Record<string, unknown>)[key];
    }
    res.json({ ...response, ...await storeDocumentPhotos(data, req.user!.id, access.role), access_role: access.role });
  } catch (err) { next(err); }
});

partnerRouter.patch('/store', async (req: AuthedRequest, res, next) => {
  try {
    const access = await requireStoreAccess(req.user!.id);
    const storeId = access.storeId;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const {
      is_active,
      open_time,
      close_time,
      avg_prep_minutes,
      photo_url,
      owner_name,
      gst_number,
      shop_establishment_number,
      fssai_number,
      pan_number,
    } = body;

    // Reject rather than silently save an obviously malformed number —
    // both are optional-to-omit (undefined skips the field entirely, same
    // as every other field here), but a NON-empty value that doesn't
    // match the real official format is a typo worth catching now, not a
    // value blindly stored and only questioned later.
    if (typeof fssai_number === 'string' && fssai_number.trim() && !isValidFssaiFormat(fssai_number)) {
      throw new AppError(400, 'INVALID_FSSAI_FORMAT', 'FSSAI license number must be exactly 14 digits.');
    }
    if (typeof pan_number === 'string' && pan_number.trim() && !isValidPanFormat(pan_number)) {
      throw new AppError(400, 'INVALID_PAN_FORMAT', 'PAN must be in the format ABCDE1234F.');
    }

    // Name, category, address, map pin and drug licence need admin review
    // (lib/storeProfileReview.ts, migration 114): moving the pin changes who
    // the store delivers to, and the category/licence decide what it may sell.
    const reviewed = reviewedChanges(body);

    // Enforced by assertNotLocked below (module-level, see its own note).
    const { data: currentDoc, error: currentDocError } = await supabase
      .from('stores')
      .select('category, drug_license_number, gst_number, shop_establishment_number, fssai_number, pan_number, admin_suspended, suspended_reason')
      .eq('id', storeId)
      .single();
    if (currentDocError || !currentDoc) throw new AppError(404, 'STORE_NOT_FOUND', 'No store for this owner.');
    // An admin suspension (migration 110) is not the partner's open/closed
    // toggle: only admin can lift it. The DB trigger enforces the same rule.
    if (is_active === true && currentDoc.admin_suspended) throw storeSuspendedError(currentDoc.suspended_reason);

    if (Object.keys(reviewed).length > 0) {
      // Same allowed set admin uses (lib/storeCategories.ts); a pharmacy must
      // hold a drug licence — judged on what the store would look like once
      // this and any still-pending change are approved.
      const pending = await pendingProfileChange(storeId);
      const pendingChanges = (pending?.changes ?? {}) as ReviewedChanges;
      const category = reviewed.category ?? pendingChanges.category ?? currentDoc.category;
      const licence = 'drug_license_number' in reviewed ? reviewed.drug_license_number
        : 'drug_license_number' in pendingChanges ? pendingChanges.drug_license_number : currentDoc.drug_license_number;
      if (reviewed.category !== undefined) assertStoreCategory(reviewed.category, (licence as string | null) ?? null);
      else if (DRUG_LICENSE_CATEGORIES.includes(String(category)) && !licence) assertStoreCategory(category, null);
    }
    // Food categories must hold an FSSAI number. Checked when a save touches
    // the FSSAI field or the category, so a food store can't clear it or
    // switch to a food category without one.
    if (fssai_number !== undefined || reviewed.category !== undefined) {
      const categoryAfter = reviewed.category ?? (await pendingProfileChange(storeId))?.changes?.category ?? currentDoc.category;
      const fssaiAfter = typeof fssai_number === 'string' ? fssai_number : currentDoc.fssai_number;
      assertFssaiForCategory(categoryAfter, fssaiAfter);
    }
    assertNotLocked('GST number', currentDoc.gst_number, gst_number);
    assertNotLocked('Shop & Establishment license', currentDoc.shop_establishment_number, shop_establishment_number);
    assertNotLocked('FSSAI license number', currentDoc.fssai_number, fssai_number);
    assertNotLocked('PAN', currentDoc.pan_number, pan_number, (v) => v.trim().toUpperCase());
    // Deliberately NOT accepting payout_upi_id/payout_upi_verified_name/
    // payout_method/payout_bank_* here — every payout-destination field
    // is only ever written by PUT /payout-account, which validates them and
    // resets the founder's verification flag (PAYOUTS.md).
    const patch: Record<string, unknown> = {};
    if (is_active !== undefined) patch.is_active = is_active;
    if (open_time !== undefined) patch.open_time = open_time;
    if (close_time !== undefined) patch.close_time = close_time;
    if (avg_prep_minutes !== undefined) patch.avg_prep_minutes = avg_prep_minutes;
    if (photo_url !== undefined) patch.photo_url = photo_url;
    if (owner_name !== undefined) patch.owner_name = owner_name;
    if (gst_number !== undefined) patch.gst_number = gst_number;
    if (shop_establishment_number !== undefined) patch.shop_establishment_number = shop_establishment_number;
    if (fssai_number !== undefined) patch.fssai_number = typeof fssai_number === 'string' ? fssai_number.trim() : fssai_number;
    if (pan_number !== undefined) patch.pan_number = typeof pan_number === 'string' ? pan_number.trim().toUpperCase() : pan_number;
    try { validateStoreFields({ ...patch, ...reviewed }); } catch (error) { throw new AppError(400, 'INVALID_STORE_FIELDS', error instanceof Error ? error.message : 'Invalid store details.'); }

    if (Object.keys(patch).length > 0) {
      const { error } = await supabase.from('stores').update(patch).eq('id', storeId).select('id').single();
      if (error?.code === 'P0409' && error.message === 'STORE_SUSPENDED') throw storeSuspendedError(null);
      if (error) throw new AppError(404, 'STORE_NOT_FOUND', 'No store for this owner.');
    }
    if (Object.keys(reviewed).length > 0) {
      // Merges into any pending request; values equal to the live store drop out.
      const { error } = await supabase.rpc('partner_request_store_profile_change', {
        p_store: storeId,
        p_user: req.user!.id,
        p_changes: reviewed,
      });
      if (error) throw error;
    }

    const { data, error } = await supabase.from('stores').select(STORE_SELECT).eq('id', storeId).single();
    if (error || !data) throw new AppError(404, 'STORE_NOT_FOUND', 'No store for this owner.');
    const response = toStoreResponse(data, await ownerPhone(req.user!.id), access.role === 'owner' ? await latestProfileChange(data.id) : null);
    if (access.role !== 'owner') {
      for (const key of Object.keys(response)) if (key.startsWith('payout_') || ['pan_number', 'gst_number', 'fssai_number', 'shop_establishment_number', 'drug_license_number'].includes(key)) delete (response as Record<string, unknown>)[key];
    }
    res.json({ ...response, ...await storeDocumentPhotos(data, req.user!.id, access.role), access_role: access.role });
  } catch (err) {
    next(err);
  }
});

// Streams the decrypted bytes of one of this owner's own store-documents
// assets (profile/Aadhaar/store KYC photos). GET /partner/store's
// profilePhotoUrl/aadhaarPhotoUrl/storePhotoUrl fields point here.
// Authorization is ownership + bucket + readiness: serve only an asset
// uploaded_by this owner, in the store-documents bucket, status 'ready'; any
// miss is a flat 404 so the endpoint never confirms another user's assetId
// exists. readPrivateDocument handles both encrypted (decrypt) and legacy
// plaintext assets. Private, never cached. (requireAuth + role store_owner are
// already enforced by partnerRouter.use above.)
partnerRouter.get('/documents/:assetId', async (req: AuthedRequest, res, next) => {
  try {
    const { data: asset } = await supabase
      .from('media_assets')
      .select('bucket, object_key, content_type, encrypted, enc_iv, enc_tag, wrapped_dek, wrap_iv, wrap_tag, kek_id, uploaded_by, status')
      .eq('id', req.params.assetId)
      .maybeSingle();
    if (!asset || asset.uploaded_by !== req.user!.id || asset.bucket !== 'store-documents' || asset.status !== 'ready') {
      throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.');
    }

    let bytes: Buffer;
    let contentType: string;
    try {
      ({ bytes, contentType } = await readPrivateDocument(asset));
    } catch (readErr) {
      // Download/decrypt failure: log server-side, leak no detail to the client.
      console.error('partner document read failed', req.params.assetId, readErr);
      throw new AppError(500, 'DOCUMENT_READ_FAILED', 'Document could not be retrieved.');
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(bytes);
  } catch (err) {
    next(err);
  }
});
// founder verifies the name in admin. Full account number never returned.
partnerRouter.get('/payout-account', async (req: AuthedRequest, res, next) => {
  try {
    const access = await requireStoreAccess(req.user!.id);
    if (access.role !== 'owner') throw new AppError(403, 'OWNER_REQUIRED', 'Only the owner can view payout account details.');
    res.json(await readPayoutAccount('stores', 'id', access.storeId));
  } catch (err) {
    next(err);
  }
});

partnerRouter.put('/payout-account', payoutAccountBudget, async (req: AuthedRequest, res, next) => {
  try {
    const storeId = await ownStoreId(req.user!.id);
    res.json(await writePayoutAccount('stores', 'id', storeId, req.body, req.user!.id));
  } catch (err) {
    next(err);
  }
});

partnerRouter.post('/payout-account/validate-upi', payoutAccountBudget, async (req: AuthedRequest, res, next) => {
  try {
    const access = await requireStoreAccess(req.user!.id);
    if (access.role !== 'owner') throw new AppError(403, 'OWNER_REQUIRED', 'Only the store owner can verify payout details.');
    res.set('Cache-Control', 'private, no-store');
    res.json(await validatePartnerUpi(req.user!.id, req.body));
  } catch (error) { next(error); }
});

// India Standard Time is a fixed +5:30 offset, no DST — same safe-to-
// hardcode reasoning jobs/weeklyPayouts.ts's own IST_OFFSET_MS already
// documents. A separate local copy here (not imported from that file) is
// deliberate — this is a single-day boundary, not a week, and the two
// have no real logic in common beyond both needing this same fixed
// offset.
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function todayIstRange(now: Date = new Date()): { start: Date; end: Date } {
  const istNow = new Date(now.getTime() + IST_OFFSET_MS);
  const istMidnight = Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate());
  return {
    start: new Date(istMidnight - IST_OFFSET_MS),
    end: new Date(istMidnight + 24 * 60 * 60 * 1000 - IST_OFFSET_MS),
  };
}

// Real, server-computed daily stats for OrdersScreen's own top-of-screen
// cards (TodayStatsCard) — these used to be derived client-side from
// whatever useOrdersStore's queue happened to hold (every non-delivered/
// non-cancelled order ever, no date scoping at all), which is why "Orders
// today" and "Today's earning" never actually meant "today." Real IST
// calendar-day boundaries here, same fixed-offset math weeklyPayouts.ts's
// own previousWeekRange already established for its own weekly boundary.
//
// ordersToday/pendingToday are scoped by placed_at (today's real order
// volume, and how many of those still need action) — earningToday is
// scoped by delivered_at instead, and only ever includes orders that
// actually reached 'delivered': a cancelled order never gets there at
// all, and neither does one whose payment is still pending, so this
// can't double-count a sale that never happened or later got refunded.
// The figure itself is net of commission (item_total - commission_amount),
// the same real money the store actually keeps — matching exactly what
// accumulates into GET /partner/payouts, not the gross customer-paid
// total (which includes the platform's own cut and the delivery fee,
// neither of which the store ever receives).
partnerRouter.get('/stats/today', async (req: AuthedRequest, res, next) => {
  try {
    const storeId = await ownStoreId(req.user!.id);
    const { start, end } = todayIstRange();

    const { data: placedToday, error: placedErr } = await supabase
      .from('orders')
      .select('status')
      .eq('store_id', storeId)
      .or(actionablePartnerOrders).eq('checkout_payment_rejected', false)
      .gte('placed_at', start.toISOString())
      .lt('placed_at', end.toISOString());
    if (placedErr) throw placedErr;

    const ordersToday = placedToday?.length ?? 0;
    const pendingToday = (placedToday ?? []).filter((o) =>
      ['placed', 'packed', 'out_for_delivery'].includes(o.status),
    ).length;

    const { data: deliveredToday, error: deliveredErr } = await supabase
      .from('orders')
      .select('item_total, store_item_total, commission_amount')
      .eq('store_id', storeId)
      .eq('status', 'delivered')
      .gte('delivered_at', start.toISOString())
      .lt('delivered_at', end.toISOString());
    if (deliveredErr) throw deliveredErr;

    const earningToday = round2((deliveredToday ?? []).reduce((sum, o) => sum + (storeItemTotal(o) - o.commission_amount), 0));

    res.json({ ordersToday, pendingToday, earningToday });
  } catch (err) {
    next(err);
  }
});

// Auth and active-store middleware above run before opening any private stream.
partnerRouter.get('/orders/events', async (req: AuthedRequest, res, next) => {
  try { attachPartnerOrderStream(req, res, await ownStoreId(req.user!.id)); }
  catch (error) { next(error); }
});

partnerRouter.get('/orders/updates', async (req: AuthedRequest, res, next) => {
  try {
    const storeId = await ownStoreId(req.user!.id);
    res.set('Cache-Control', 'private, no-store');
    res.json(await readPartnerQueueDigest(storeId));
  } catch (error) { next(error); }
});

// Read only tracked orders that left a bounded queue page. This preserves
// delivery earning transitions without repeatedly transferring completed orders.
partnerRouter.get('/orders/transitions', async (req: AuthedRequest, res, next) => {
  try {
    const ids = typeof req.query.ids === 'string' ? req.query.ids.split(',') : [];
    if (!ids.length || ids.length > 100 || ids.some(id => !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))) {
      throw new AppError(400, 'INVALID_ORDER_IDS', 'Provide up to 100 order IDs.');
    }
    const storeId = await ownStoreId(req.user!.id);
    const { data, error } = await supabase.from('orders').select(PARTNER_ORDER_SELECT)
      .eq('store_id', storeId).in('id', [...new Set(ids)])
      .or(actionablePartnerOrders).eq('checkout_payment_rejected', false).limit(100);
    if (error) throw error;
    res.set('Cache-Control', 'private, no-store');
    res.json((data ?? []).map(toStoreOrder));
  } catch (error) { next(error); }
});

partnerRouter.get('/orders', async (req: AuthedRequest, res, next) => {
  try {
    const storeId = await ownStoreId(req.user!.id);
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    if (req.query.status !== undefined && typeof req.query.status !== 'string') throw new AppError(400, 'INVALID_STATUS', 'Provide one order status.');
    if (req.query.view !== undefined && (typeof req.query.view !== 'string' || !['queue', 'history'].includes(req.query.view))) throw new AppError(400, 'INVALID_VIEW', 'Invalid order view.');
    if (req.query.summary !== undefined && (req.query.summary !== '1' || req.query.view === 'queue')) throw new AppError(400, 'INVALID_SUMMARY', 'Summary reads are available for order history only.');
    if (search.length > 80 || (req.query.search !== undefined && typeof req.query.search !== 'string')) throw new AppError(400, 'INVALID_SEARCH', 'Search must be at most 80 characters.');
    if (status && !['placed', 'packed', 'out_for_delivery', 'delivered', 'cancelled', 'failed'].includes(status)) throw new AppError(400, 'INVALID_STATUS', 'Invalid order status.');
    const page = readPage(req, `partner-orders:${storeId}:${req.query.view ?? "history"}:${search}:${status}`);
    const historySelect = 'id,order_number,status,total,store_item_total,placed_at' as const;
    const projection: typeof historySelect | typeof PARTNER_ORDER_SELECT = req.query.summary === '1' ? historySelect : PARTNER_ORDER_SELECT;
    let query = supabase.from('orders')
      .select(projection)
      .eq('store_id', storeId);
    query = query.or(actionablePartnerOrders).eq('checkout_payment_rejected', false);
    if (search) query = query.ilike('order_number', `%${search.replace(/[\\%_]/g, '\\$&')}%`);
    if (status) query = query.eq('status', status);
    let queueFilter: string | undefined;
    if (req.query.view === 'queue') {
      queueFilter = `status.in.(${ACTIVE_PARTNER_FILTER})`;
    }
    if (page.cursor) queueFilter = queueFilter ? `and(or(${queueFilter}),or(${cursorFilter('placed_at', page.cursor)}))` : cursorFilter('placed_at', page.cursor);
    if (queueFilter) query = query.or(queueFilter);
    // Both allowlisted projections include these cursor fields. Keeping the
    // response contract explicit avoids Supabase parsing a projection union.
    const { data, error } = await query.order('placed_at', { ascending: false }).order('id', { ascending: false }).limit(page.limit + 1)
      .overrideTypes<Array<{ id: string; placed_at: string } & Record<string, unknown>>, { merge: false }>();
    if (error) throw error;
    sendPage(res, (data ?? []).map(toStoreOrder), page, 'placed_at');
  } catch (err) {
    next(err);
  }
});

// Independent detail read supports notification cold starts and cancelled history.
partnerRouter.get('/orders/:id', async (req: AuthedRequest, res, next) => {
  try {
    const storeId = await ownStoreId(req.user!.id);
    const { data, error } = await supabase.from('orders').select(PARTNER_ORDER_SELECT)
      .eq('store_id', storeId).eq('id', req.params.id)
      .or(actionablePartnerOrders).eq('checkout_payment_rejected', false).maybeSingle();
    if (error) throw error;
    if (!data) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found for this store.');
    res.json(toStoreOrder(data));
  } catch (error) { next(error); }
});

partnerRouter.post('/orders/:id/accept', async (req: AuthedRequest, res, next) => {
  try {
    const storeId = await ownStoreId(req.user!.id);
    const { error } = await supabase.rpc('partner_accept_order', {
      p_order: req.params.id, p_store: storeId, p_user: req.user!.id,
    });
    if (error) throw partnerOrderError(error);
    const { data, error: readError } = await supabase.from('orders').select(PARTNER_ORDER_SELECT)
      .eq('store_id', storeId).eq('id', req.params.id).single();
    if (readError) throw readError;
    res.json(toStoreOrder(data));
  } catch (error) { next(error); }
});

// Store-owner read of every review left for their own store (RLS
// reviews_store_owner_read, migration 020) — the customer app already
// writes these (POST /reviews); this is the partner-side counterpart the
// store owner sees. owner_reply/owner_replied_at (migration 053) let the
// owner respond — written only via PATCH below, never here.
partnerRouter.get('/reviews', async (req: AuthedRequest, res, next) => {
  try {
    const storeId = await ownStoreId(req.user!.id);
    const page = readPage(req, `partner-reviews:${storeId}`);
    let query = supabase
      .from('reviews')
      .select('id, rating, comment, created_at, owner_reply, owner_replied_at, users!customer_id(name), orders!order_id(order_number)')
      .eq('store_id', storeId)
;
    if (page.cursor) query = query.or(cursorFilter('created_at', page.cursor));
    const { data, error } = await query.order('created_at', { ascending: false }).order('id', { ascending: false }).limit(page.limit + 1);
    if (error) throw error;
    sendPage(res, data ?? [], page, 'created_at');
  } catch (err) {
    next(err);
  }
});

// Owner reply to one review. Reply-only allowlist (never rating/comment —
// those are the customer's) and the .eq('store_id', storeId) on the UPDATE
// itself scopes it to the caller's own store, so an owner can't reply to
// another store's review even by guessing an id. Empty/blank body clears
// the reply (owner_replied_at follows).
partnerRouter.patch('/reviews/:id', async (req: AuthedRequest, res, next) => {
  try {
    const storeId = await ownStoreId(req.user!.id);
    const { reply } = req.body as { reply?: string };
    const trimmed = typeof reply === 'string' ? reply.trim() : '';
    if (trimmed.length > 1000) throw new AppError(400, 'REPLY_TOO_LONG', 'Reply must be 1000 characters or fewer.');
    const clearing = trimmed.length === 0;
    const { data, error } = await supabase
      .from('reviews')
      .update({
        owner_reply: clearing ? null : trimmed,
        owner_replied_at: clearing ? null : new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .eq('store_id', storeId)
      .select('id, rating, comment, created_at, owner_reply, owner_replied_at, users!customer_id(name), orders!order_id(order_number)')
      .single();
    if (error) throw error;
    res.json(data);
  } catch (err) {
    next(err);
  }
});

// Product photo upload — base64 in, public R2 URL out. Same
// bucket/pattern as admin's own upload route (apps/admin/src/app/api/
// upload — 'product-images'), so a photo uploaded from either app renders
// identically wherever products.image_url is read. Re-encoded to webp
// (utils/image.ts's toWebp) before it ever reaches R2 — same
// normalization admin's own upload route does, so every product photo is
// webp regardless of which app uploaded it or what format the source
// camera/gallery photo was in.
partnerRouter.post('/product-photo', async (req: AuthedRequest, res, next) => {
  try {
    const { base64 } = req.body as { base64?: string };
    if (!base64) throw new AppError(400, 'MISSING_FIELDS', 'base64 is required.');

    const storeId = await ownStoreId(req.user!.id);
    const webpBuffer = await toWebp(decodeImage(base64));
    const asset = await storePublicImage({ folder: 'products', bytes: webpBuffer, scope: storeId, uploadedBy: req.user!.id });
    res.status(201).json(asset);
  } catch (err) {
    next(err);
  }
});

// Store-wide exact counts stay independent of product search and pagination.
partnerRouter.get('/products/overview', async (req: AuthedRequest, res, next) => {
  try {
    const storeId = await ownStoreId(req.user!.id);
    const results = await Promise.all([
      supabase.from('products').select('id', { count: 'exact', head: true }).eq('store_id', storeId),
      supabase.from('products').select('id', { count: 'exact', head: true }).eq('store_id', storeId).eq('approval_status', 'approved'),
      supabase.from('products').select('name', { count: 'exact' }).eq('store_id', storeId).eq('approval_status', 'pending').order('name').limit(2),
      supabase.from('products').select('name', { count: 'exact' }).eq('store_id', storeId).eq('stock_status', 'out_of_stock').order('name').limit(2),
      supabase.from('products').select('name,stock_quantity', { count: 'exact' }).eq('store_id', storeId).eq('stock_tracking_enabled', true).neq('stock_status', 'out_of_stock').gt('stock_quantity', 0).lt('stock_quantity', 5).order('stock_quantity').order('name').limit(1),
    ]);
    for (const result of results) if (result.error) throw result.error;
    const [total, live, pending, out, low] = results;
    res.set('Cache-Control', 'private, no-store');
    res.json({ total: total.count ?? 0, live: live.count ?? 0, pending: pending.count ?? 0,
      notLive: Math.max(0, (total.count ?? 0) - (live.count ?? 0) - (pending.count ?? 0)),
      outOfStock: out.count ?? 0, runningLow: low.count ?? 0,
      pendingNames: pending.data?.map(item => item.name) ?? [], outOfStockNames: out.data?.map(item => item.name) ?? [],
      lowStockExample: low.data?.[0] ?? null });
  } catch (error) { next(error); }
});

partnerRouter.get('/products', async (req: AuthedRequest, res, next) => {
  try {
    const storeId = await ownStoreId(req.user!.id);
    const selection = cataloguePage(req, storeId);
    const data = await readCatalogue(storeId, selection);
    sendPage(res, data, selection.page, 'id');
  } catch (err) {
    next(err);
  }
});

partnerRouter.get('/catalogue/categories', async (_req, res, next) => {
  try {
    const { data, error } = await supabase.from('categories')
      .select('id, name, sub_categories!inner(id, name)')
      .eq('is_active', true)
      .eq('sub_categories.is_active', true)
      .order('sort_order').order('name')
      .order('sort_order', { referencedTable: 'sub_categories' })
      .order('name', { referencedTable: 'sub_categories' });
    if (error) throw error;
    res.json((data ?? []).map(({ id, name, sub_categories }) => ({ id, name, subCategories: sub_categories })));
  } catch (err) { next(err); }
});

partnerRouter.get('/catalogue/suggestions', async (req, res, next) => {
  try {
    const query = typeof req.query.q === 'string' ? req.query.q.trim().replace(/\s+/g, ' ').slice(0, 80) : '';
    if (query.length < 2) { res.json([]); return; }
    const { data, error } = await supabase.from('catalogue_items')
      .select('id, name, sub_category_id, sub_categories!inner(category_id, categories!inner(id))')
      .eq('sub_categories.is_active', true)
      .eq('sub_categories.categories.is_active', true)
      .ilike('name', `%${query.replace(/[\\%_]/g, '\\$&')}%`)
      .order('name').order('id').limit(8)
      .overrideTypes<Array<{
        id: string;
        name: string;
        sub_category_id: string;
        sub_categories: { category_id: string };
      }>, { merge: false }>();
    if (error) throw error;
    res.json((data ?? []).map((item) => ({
      id: item.id, name: item.name, subCategoryId: item.sub_category_id,
      categoryId: item.sub_categories.category_id,
    })));
  } catch (err) { next(err); }
});

partnerRouter.post('/products', async (req: AuthedRequest, res, next) => {
  try {
    const storeId = await ownStoreId(req.user!.id);
    // storeId always comes from the caller's own store, never req.body —
    // a store owner can only ever create a product for themselves, even if
    // the request body carries a different storeId.
    const { photoAssetIds, categoryId, subCategoryId, catalogueItemId } = req.body;
    const hasSubmission = photoAssetIds !== undefined || categoryId !== undefined || subCategoryId !== undefined || catalogueItemId !== undefined;
    const input: Partial<ProductInput> = hasSubmission
      ? { storeId, name: req.body.name ?? '', category: 'Catalogue', stockStatus: req.body.stockStatus, variants: req.body.variants }
      : { ...req.body, storeId };
    validateProductInput(input, { allowUnnamed: hasSubmission });

    // A store owner's own product never goes live on its own — see this
    // router's own note at the top and backend/src/routes/stores.ts's
    // customer-facing feeds, every one of which filters to 'approved'
    // only. Admin's own POST /api/products (apps/admin) sets 'approved'
    // instead, since a founder adding a product for a store is already the
    // approval.
    const fields = { ...toProductRow(input), approval_status: 'pending' };
    const variants = toVariantPayload(input.variants, input.stockQuantity);
    let productId: string;
    if (hasSubmission) {
      const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
      const isUuid = (value: unknown): value is string => typeof value === 'string' && uuid.test(value);
      if ((categoryId != null && !isUuid(categoryId)) || (subCategoryId != null && !isUuid(subCategoryId))
        || (catalogueItemId != null && (!isUuid(catalogueItemId) || !subCategoryId))) {
        throw new AppError(400, 'INVALID_CATEGORY', 'Select an available category or clear the selection.');
      }
      if (!Array.isArray(photoAssetIds) || photoAssetIds.length < 1 || photoAssetIds.length > 5 || !photoAssetIds.every(isUuid)) {
        throw new AppError(400, 'INVALID_PHOTOS', 'Take between one and five product photos.');
      }
      if (input.name.trim().length > 200) {
        throw new AppError(400, 'INVALID_PRODUCT', 'Use a name of 200 characters or less.');
      }
      for (const [index, variant] of input.variants.entries()) {
        if (variant.originalPrice == null) continue;
        if (variant.originalPrice < variant.price) {
          throw new AppError(400, 'INVALID_PRODUCT', 'MRP must be at least the store price for each size.');
        }
        // Keep explicitly entered MRP even when it equals the price.
        variants[index]!.original_price = variant.originalPrice;
        if (index === 0) fields.original_price = variant.originalPrice;
      }
      const { data, error } = await supabase.rpc('save_partner_catalogue_submission', {
        p_store: storeId,
        p_fields: { ...fields, category_id: categoryId ?? null },
        p_variants: variants,
        p_sub_category: subCategoryId ?? null,
        p_catalogue_item: catalogueItemId ?? null,
        p_photos: photoAssetIds,
      });
      if (error?.code === 'P0400') throw new AppError(400, 'INVALID_PRODUCT', error.message);
      if (error?.code === 'P0409') throw new AppError(409, 'DUPLICATE_PRODUCT', error.message);
      if (error) throw error;
      productId = data as string;
    } else {
      productId = await saveCatalogueProduct({ productId: null, storeScope: storeId, fields, variants });
    }
    const { data, error: refetchError } = await supabase
      .from('products')
      .select('*, product_variants(*)')
      .eq('id', productId)
      .single();
    if (refetchError) throw refetchError;

    res.status(201).json(withoutMarkup(data));
  } catch (err) {
    next(asValidationError(err));
  }
});

partnerRouter.patch('/products/:id', async (req: AuthedRequest, res, next) => {
  try {
    const storeId = await ownStoreId(req.user!.id);
    // A true partial update: only fields present in the body are written,
    // so a partner edit never erases admin-set metadata (local_name,
    // description, freshness_tag, is_veg) the partner app doesn't send.
    // storeId is never taken from the body — the RPC scopes to this store.
    const input: unknown = req.body;
    validateProductPatch(input);
    const fields: Record<string, unknown> = { ...toProductPatchRow(input) };

    if (input.imageUrl !== undefined) {
      // scoped by store_id so a store owner cannot read another store's
      // product even with a guessed product id
      const { data: current, error: fetchError } = await supabase
        .from('products')
        .select('image_url, approval_status')
        .eq('id', req.params.id)
        .eq('store_id', storeId)
        .single();
      if (fetchError || !current) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Not found for this store.');
      // An approved product is LIVE — a new photo can't overwrite image_url
      // without admin consent, so it's queued in pending_image_url instead
      // (see resolveEditImage). Name and pack prices are gated the same way
      // inside save_catalogue_product (migration 115).
      Object.assign(fields, resolveEditImage(current.image_url, current.approval_status, input.imageUrl));
    }

    const productId = await saveCatalogueProduct({
      productId: String(req.params.id),
      storeScope: storeId,
      fields,
      variants: input.variants ? toVariantPayload(input.variants, input.stockQuantity) : null,
    });
    const { data, error: refetchError } = await supabase
      .from('products')
      .select('*, product_variants(*)')
      .eq('id', productId)
      .single();
    if (refetchError) throw refetchError;

    res.json(withoutMarkup(data));
  } catch (err) {
    next(asValidationError(err));
  }
});

partnerRouter.delete('/products/:id', async (req: AuthedRequest, res, next) => {
  try {
    const storeId = await ownStoreId(req.user!.id);
    // scoped by store_id, same guard as PATCH above — a store owner cannot
    // delete another store's product even with a guessed product id.
    const { data, error } = await supabase
      .from('products')
      .delete()
      .eq('id', req.params.id)
      .eq('store_id', storeId)
      .select('id')
      .maybeSingle();
    if (error) {
      // order_items.product_id has no cascade/set-null (confdeltype 'a' —
      // restrict), deliberately: unit_price_at_order is denormalized so a
      // past order's own record never changes, but that only holds if the
      // product row it points to still exists. A product that's ever been
      // ordered can't be hard-deleted without losing that history — the
      // real fix is marking it out of stock instead, not deleting it.
      if (error.code === '23503') {
        throw new AppError(409, 'PRODUCT_HAS_ORDERS', 'This product has past orders and can’t be deleted — mark it out of stock instead.');
      }
      throw error;
    }
    if (!data) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Not found for this store.');

    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// What this store's NEW orders are charged: the store's own rate when admin
// set one (115), else the rate of each product's category, with the default
// (commissionRate) for a category without one, and the per-order cap.
// Shown by the partner app/dashboard instead of a hard-coded percentage.
partnerRouter.get('/commission', async (req: AuthedRequest, res, next) => {
  try {
    const storeId = await ownStoreId(req.user!.id);
    res.json(await getStoreCommissionCard(storeId));
  } catch (err) {
    next(err);
  }
});

partnerRouter.get('/payouts', async (req: AuthedRequest, res, next) => {
  try {
    const storeId = await ownStoreId(req.user!.id);
    const page = readPage(req, `partner-payouts:${storeId}`, 'date');
    let query = supabase.from('payouts').select('id, store_id, week_start, week_end, gross_amount, commission_deducted, net_payout, status, paid_at, utr, payment_mode, payment_note').eq('store_id', storeId);
    if (page.cursor) query = query.or(cursorFilter('week_start', page.cursor));
    const { data, error } = await query.order('week_start', { ascending: false }).order('id', { ascending: false }).limit(page.limit + 1);
    if (error) throw error;

    // One bounded RPC replaces one network count request per payout.
    const { data: counts, error: countError } = await supabase.rpc('partner_payout_counts', { p_store: storeId, p_ids: (data ?? []).map(p => p.id) });
    if (countError) throw countError;
    const byId = new Map((counts ?? []).map((row: { id: string; order_count: number }) => [row.id, Number(row.order_count)]));
    // utr/paymentMode/paidAt per PAYOUTS.md (snake_case originals kept for older app builds).
    const withOrderCounts = (data ?? []).map(payout => ({ ...payout, order_count: byId.get(payout.id) ?? 0, paymentMode: payout.payment_mode, paidAt: payout.paid_at }));

    sendPage(res, withOrderCounts, page, 'week_start');
  } catch (err) {
    next(err);
  }
});

// Real order-by-order commission breakdown for one settlement — every
// figure on payouts (gross_amount/commission_deducted/net_payout) is
// jobs/weeklyPayouts.ts's own SUM across exactly the delivered orders in
// that store's week_start..week_end window; this re-runs the same real
// query scoped to those same bounds instead of ever inventing a synthetic
// split (data.ts's own former buildOrderLines placeholder divided the
// total evenly across a fake order count — never what an owner actually
// earned per order). Scoped to the caller's own store via ownStoreId, and
// the payout row itself must also belong to that store — a store owner
// guessing another store's payout id gets a 404, not someone else's
// commission breakdown.
partnerRouter.get('/payouts/:id/orders', async (req: AuthedRequest, res, next) => {
  try {
    const storeId = await ownStoreId(req.user!.id);
    const { data: payout, error: payoutErr } = await supabase
      .from('payouts')
      .select('id, store_id, week_start, week_end, net_payout')
      .eq('id', req.params.id)
      .eq('store_id', storeId)
      .single();
    if (payoutErr || !payout) throw new AppError(404, 'PAYOUT_NOT_FOUND', 'No payout with that id for this store.');

    // week_start/week_end are IST calendar dates (plain `date` columns,
    // weeklyPayouts.ts's own note) — delivered_at is a real timestamptz,
    // so the end bound must be exclusive of the NEXT day's start, not a
    // same-day upper bound that would silently drop that day's own
    // deliveries.
    const page = readPage(req, `payout-orders:${storeId}:${payout.id}`);
    let query = supabase
      .from('orders')
      .select('id, order_number, item_total, store_item_total, commission_amount, delivered_at')
      .eq('store_id', storeId)
      .eq('status', 'delivered')
      .gte('delivered_at', `${payout.week_start}T00:00:00+05:30`)
      .lt('delivered_at', `${payout.week_end}T00:00:00+05:30`)
;
    if (page.cursor) query = query.or(cursorFilter('delivered_at', page.cursor));
    const { data: orders, error: ordersErr } = await query.order('delivered_at', { ascending: false }).order('id', { ascending: false }).limit(page.limit + 1);
    if (ordersErr) throw ordersErr;

    const { data: counts, error: countError } = await supabase.rpc('partner_payout_counts', { p_store: storeId, p_ids: [payout.id] });
    if (countError) throw countError;
    sendPage(res, (orders ?? []).map(o => ({
      id: o.id, orderNumber: o.order_number, deliveredAt: o.delivered_at,
      grossAmount: storeItemTotal(o), commissionAmount: o.commission_amount,
      netAmount: storeItemTotal(o) - o.commission_amount,
      // The rate this order was actually charged at (rates can change, so
      // this comes from the order's own amounts, not today's rate).
      commissionRate: storeItemTotal(o) > 0 ? Math.round((Number(o.commission_amount) / storeItemTotal(o)) * 10000) / 10000 : 0,
    })), page, 'deliveredAt', { summary: { netTotal: Number(payout.net_payout), orderCount: Number(counts?.[0]?.order_count ?? 0) } });

  } catch (err) {
    next(err);
  }
});
