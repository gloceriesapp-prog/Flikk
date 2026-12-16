// Find the Gloceries account for a phone number, or create it, the same way
// the backend's OTP sign-in does (backend/src/auth/loginOtp.ts
// findOrCreateAuthUser + authenticate.ts provision): a confirmed Supabase
// auth user plus its public.users row (role 'customer' until a store role is
// granted). When that person later signs in with an OTP, login finds this
// account by phone and they land in it, already holding the store role.
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ownerPhoneVariants } from '@/lib/storeValidation';

export class PhoneAccountError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const digits = (phone: string) => phone.replace(/\D/g, '');

async function findAuthUserId(phone: string): Promise<string | undefined> {
  // ponytail: pages through auth users; only reached for a phone that exists
  // in auth without an account row (an unfinished sign-in). Fine at this size.
  for (let page = 1; page <= 50; page += 1) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return undefined;
    const match = data.users.find(user => user.phone && digits(user.phone) === digits(phone));
    if (match) return match.id;
    if (data.users.length < 1000) return undefined;
  }
  return undefined;
}

/** phone: canonical +91XXXXXXXXXX (normalizeOwnerPhone). */
export async function findOrCreatePhoneAccount(phone: string): Promise<{ id: string; role: string; created: boolean }> {
  const { data: rows, error } = await supabaseAdmin.from('users').select('id, role').in('phone', ownerPhoneVariants(phone)).limit(2);
  if (error) throw error;
  if ((rows?.length ?? 0) > 1) throw new PhoneAccountError(409, 'More than one account uses that phone. Resolve the duplicate account first.');
  if (rows?.[0]) return { ...rows[0], created: false };

  const created = await supabaseAdmin.auth.admin.createUser({ phone, phone_confirm: true });
  const id = created.data.user?.id ?? await findAuthUserId(phone);
  if (!id) throw new Error('Could not create an account for that phone.');
  // Never overwrite a row a concurrent sign-in just made.
  const { error: rowError } = await supabaseAdmin.from('users').upsert({ id, phone, role: 'customer' }, { onConflict: 'id', ignoreDuplicates: true });
  if (rowError) throw rowError;
  return { id, role: 'customer', created: true };
}
