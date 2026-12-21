import { ApiError, apiRequest } from '../../api/client';

export interface CustomerOnboardingState {
  required: boolean;
  step: 'name' | 'age' | 'complete';
  name: string | null;
  age: number | null;
  email?: string | null;
  // An authenticated legacy backend has no name/age setup capability yet.
  // This is compatibility state only; it never writes a completion record.
  supported?: boolean;
}
export const onboardingKey = (customerId: string | null) => ['customer-onboarding', customerId] as const;
export function parseCustomerOnboarding(value: unknown): CustomerOnboardingState {
  const row = value as Partial<CustomerOnboardingState> | null;
  const validName = row?.name === null || typeof row?.name === 'string' && !!row.name.trim() && row.name.length <= 100;
  const validEmail = row?.email === undefined || row.email === null || typeof row.email === 'string';
  const validAge = row?.age === null || typeof row?.age === 'number' && Number.isInteger(row.age) && row.age >= 1 && row.age <= 120;
  if (!row || typeof row.required !== 'boolean' || !validName || !validAge || !validEmail
    || (row.required ? !['name', 'age'].includes(row.step ?? '') : row.step !== 'complete')
    || (row.step === 'age' && !row.name?.trim())) {
    throw new ApiError(502, 'INVALID_ONBOARDING_RESPONSE', 'Could not load your account setup. Please retry.');
  }
  return row as CustomerOnboardingState;
}
export async function fetchCustomerOnboarding(signal?: AbortSignal) {
  try {
    return parseCustomerOnboarding(await apiRequest<unknown>('/auth/customer-onboarding', { signal }));
  } catch (error) {
    // A missing route on the older deployed API is different from a failed
    // profile lookup. Never skip setup on 401/403/5xx or malformed state.
    if (!(error instanceof ApiError) || error.status !== 404 || !['UNKNOWN_ERROR', 'ROUTE_NOT_FOUND'].includes(error.code)) throw error;
    const account = await apiRequest<{ role: string; phone: string; name: string | null; customer_onboarding_supported?: boolean }>('/auth/me', { signal });
    if (account.role !== 'customer' || account.customer_onboarding_supported === true || typeof account.phone !== 'string' || !account.phone.trim()
      || (account.name !== null && typeof account.name !== 'string')) {
      throw new ApiError(503, 'ONBOARDING_UNAVAILABLE', 'Could not load your account setup. Please retry.');
    }
    return { required: false, step: 'complete', name: account.name, age: null, supported: false } as CustomerOnboardingState;
  }
}
export async function saveCustomerOnboarding(patch: { name: string; email?: string | null }) {
  return parseCustomerOnboarding(await apiRequest<unknown>('/auth/customer-onboarding', { method: 'PATCH', body: patch }));
}
