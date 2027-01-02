import { validateStoreFields } from '../../../../backend/src/stores/validation';
// Admin "Add store" — creates a live store for an existing Gloceries
// account, the same end state as approving a partner application
// (app/api/approvals/stores/[userId]/route.ts): a stores row owned by that
// user, the user flipped to role store_owner + is_approved. stores.owner_user_id
// is NOT NULL (001_init.sql), so the owner is looked up by phone; the owner
// must have signed in once (any Gloceries app) so their account exists.
// Exception: with no owner phone, the name alone is enough. That store is
// "setup pending": closed and hidden until an owner is added, which needs the
// details below (missingForGoLive).
// lat/lng are required to go live: without a map pin the store is invisible to
// customers (nearby discovery sorts and filters by distance from it).
// Payout details are not collected here — set them on the store page (the
// real payout_* columns) or let the partner add them in the partner app.

export interface StoreWriteInput {
  name: string;
  category: string;
  ownerName: string;
  // The owner's login phone (users.phone) — required, used to find the account.
  ownerPhone: string;
  // Optional storefront contact number (stores.phone).
  phone?: string | null;
  addressLine: string;
  city: string;
  state: string;
  country: string;
  // Both set, or neither while setup is pending.
  lat?: number;
  lng?: number;
  openTime: string;
  closeTime: string;
  photoUrl?: string | null;
  fssaiNumber: string;
  shopEstablishmentNumber: string;
  panNumber: string;
  gstNumber?: string | null;
  udyamNumber?: string | null;
  // Pharmacy only — a separately regulated, stricter path.
  drugLicenseNumber?: string | null;
  // Needed only when more than one zone is active.
  zoneId?: string | null;
}

function required(value: string | undefined | null, label: string): asserts value is string {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} is required.`);
}


// Same canonical form the backend writes at OTP verify (lib/phone.ts):
// +91 followed by the 10-digit local number. Null when not a valid number.
export function normalizeOwnerPhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const digits = raw.replace(/\D/g, '');
  const local = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  return local.length === 10 ? `+91${local}` : null;
}

export function ownerPhoneVariants(canonical: string): string[] {
  const local = canonical.slice(3);
  return [canonical, `91${local}`, local];
}

/** A store added without an owner phone waits for its details. */
export function isSetupPending(input: { ownerPhone?: string | null }): boolean {
  return !input.ownerPhone?.trim();
}

/** What is still needed before this store (a `stores` row) can get an owner. */
export function missingForGoLive(row: Record<string, unknown>): string[] {
  const needed: [string, string][] = [
    ['owner_name', "Owner's name"], ['address_line', 'Address'], ['city', 'City'], ['state', 'State'],
    ['country', 'Country'], ['lat', 'Map pin'], ['lng', 'Map pin'], ['open_time', 'Opening time'],
    ['close_time', 'Closing time'], ['fssai_number', 'FSSAI number'],
    ['shop_establishment_number', 'Shop & Establishment number'], ['pan_number', "Owner's PAN"],
    ...(row.category === 'Pharmacy' ? [['drug_license_number', 'Drug licence number'] as [string, string]] : []),
  ];
  return [...new Set(needed.filter(([column]) => row[column] == null || String(row[column]).trim() === '').map(([, label]) => label))];
}

// The fields that were filled in, as stores columns: blanks are not checked.
function filledFields(input: Partial<StoreWriteInput>): Record<string, unknown> {
  const fields = { name: input.name, category: input.category, owner_name: input.ownerName, phone: input.phone,
    address_line: input.addressLine, city: input.city, state: input.state, country: input.country,
    lat: input.lat, lng: input.lng, open_time: input.openTime, close_time: input.closeTime,
    photo_url: input.photoUrl, pan_number: input.panNumber?.trim().toUpperCase(), fssai_number: input.fssaiNumber,
    shop_establishment_number: input.shopEstablishmentNumber, gst_number: input.gstNumber };
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value != null && value !== ''));
}

export function validateStoreInput(input: Partial<StoreWriteInput>): asserts input is StoreWriteInput {
  validateStoreFields(filledFields(input));
  required(input.name, 'Store name');
  required(input.category, 'Category');
  const hasLat = input.lat != null;
  if (hasLat !== (input.lng != null)) throw new Error('Set both latitude and longitude, or leave both empty.');
  if (isSetupPending(input)) return;
  if (!normalizeOwnerPhone(input.ownerPhone)) throw new Error("Enter the owner's 10-digit mobile number.");
  if (!hasLat) throw new Error('Store location (latitude and longitude) is required — without it customers cannot find the store.');
  required(input.ownerName, "Owner's name");
  required(input.addressLine, 'Address');
  required(input.city, 'City');
  required(input.state, 'State');
  required(input.country, 'Country');
  required(input.openTime, 'Opening time');
  required(input.closeTime, 'Closing time');
  required(input.fssaiNumber, 'FSSAI license/registration number');
  required(input.shopEstablishmentNumber, 'Shop & Establishment license number');
  required(input.panNumber, "Owner's PAN");
  if (input.category === 'Pharmacy') required(input.drugLicenseNumber, 'Drug License number');
}

export interface StoreRow {
  owner_user_id: string | null;
  zone_id: string;
  name: string;
  category: string;
  owner_name: string | null;
  phone: string | null;
  address_line: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  district: string;
  lat: number | null;
  lng: number | null;
  open_time: string | null;
  close_time: string | null;
  photo_url: string | null;
  fssai_number: string | null;
  shop_establishment_number: string | null;
  pan_number: string | null;
  gst_number: string | null;
  udyam_number: string | null;
  drug_license_number: string | null;
  is_active: boolean;
}

const text = (value: string | null | undefined) => value?.trim() || null;

export function toStoreRow(input: StoreWriteInput, ownerUserId: string | null, zoneId: string): StoreRow {
  return {
    owner_user_id: ownerUserId,
    zone_id: zoneId,
    name: input.name.trim(),
    category: input.category,
    owner_name: text(input.ownerName),
    phone: text(input.phone),
    address_line: text(input.addressLine),
    city: text(input.city),
    state: text(input.state),
    country: text(input.country),
    // district is the pre-existing column stores/[id] and the customer app
    // already read — city is the closer real-world fit for it.
    district: input.city?.trim() ?? '',
    lat: input.lat ?? null,
    lng: input.lng ?? null,
    open_time: text(input.openTime),
    close_time: text(input.closeTime),
    photo_url: text(input.photoUrl),
    fssai_number: text(input.fssaiNumber),
    shop_establishment_number: text(input.shopEstablishmentNumber),
    pan_number: text(input.panNumber)?.toUpperCase() ?? null,
    gst_number: text(input.gstNumber),
    udyam_number: text(input.udyamNumber),
    drug_license_number: input.category === 'Pharmacy' ? text(input.drugLicenseNumber) : null,
    // Without an owner the database refuses a live store.
    is_active: ownerUserId !== null,
  };
}
