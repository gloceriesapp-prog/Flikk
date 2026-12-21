// Maps to GET/POST /addresses, PATCH /addresses/:id, PATCH /addresses/:id/default, DELETE
// /addresses/:id (backend/src/routes/addresses.ts) — the real address book.
// A customer's first order collects one of these for real; every order
// after that reuses it automatically (CheckoutScreen's own note).

import { apiRequest } from './client';
import { matchSavedAddress } from '../features/delivery-address/matchSavedAddress';

export interface ApiAddress {
  id: string;
  label: string;
  line1: string;
  landmark: string | null;
  recipient_name: string;
  recipient_phone: string | null;
  delivery_instructions: string | null;
  latitude: number | null;
  longitude: number | null;
  map_address: string | null;
  is_default: boolean;
}

export interface CreateAddressInput {
  label?: string;
  line1: string;
  landmark?: string;
  recipient_name: string;
  recipient_phone?: string;
  delivery_instructions?: string;
  latitude: number;
  longitude: number;
  // Full reverse-geocoded address from the map pin (distinct from line1).
  map_address?: string;
  // Create only: becomes the default in the same server transaction.
  make_default?: boolean;
}

export function fetchAddresses(): Promise<ApiAddress[]> {
  return apiRequest('/addresses');
}

export async function createAddress(input: CreateAddressInput): Promise<ApiAddress> {
  // Recheck at save time too: another address flow may have saved this pin
  // since the map opened. Reuse its details rather than overwrite or duplicate.
  const existing = matchSavedAddress(await fetchAddresses(), input);
  if (existing) return input.make_default && !existing.is_default ? setDefaultAddress(existing.id) : existing;
  return apiRequest('/addresses', { method: 'POST', body: input });
}

// Owner-only edit; the server re-validates every field and the map pin.
export async function updateAddress(id: string, input: Omit<CreateAddressInput, 'make_default'>): Promise<ApiAddress> {
  const existing = matchSavedAddress((await fetchAddresses()).filter(address => address.id !== id), input);
  if (existing) throw new Error('An address is already saved at this location. Use that address instead.');
  return apiRequest(`/addresses/${id}`, { method: 'PATCH', body: input });
}

export function setDefaultAddress(id: string): Promise<ApiAddress> {
  return apiRequest(`/addresses/${id}/default`, { method: 'PATCH' });
}

export function deleteAddress(id: string): Promise<{ ok: true }> {
  return apiRequest(`/addresses/${id}`, { method: 'DELETE' });
}
