// The account that will own a store, found by its login phone. Shared by "Add
// store" and "Add owner". Server only (service role).
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ownerPhoneVariants } from '@/lib/storeValidation';

export async function findStoreOwner(phone: string): Promise<{ id: string } | { error: string; status: number }> {
  const { data: owners, error: ownerError } = await supabaseAdmin
    .from('users')
    .select('id, role')
    .in('phone', ownerPhoneVariants(phone))
    .limit(2);
  if (ownerError) throw ownerError;
  if (!owners?.length) {
    return { error: 'No Gloceries account uses that phone. Ask the owner to sign in to the Gloceries Partner app once with it, then try again.', status: 404 };
  }
  if (owners.length > 1) return { error: 'More than one account matches that phone. Resolve the duplicate account first.', status: 409 };
  const owner = owners[0];
  if (owner.role === 'rider' || owner.role === 'admin') {
    return { error: `That phone belongs to a ${owner.role} account. One phone number can hold only one role.`, status: 409 };
  }
  const { count, error: countError } = await supabaseAdmin.from('stores').select('id', { count: 'exact', head: true }).eq('owner_user_id', owner.id);
  if (countError) throw countError;
  if ((count ?? 0) > 0) return { error: 'That account already owns a store. Edit the existing store instead.', status: 409 };
  return { id: owner.id };
}

/** Database refusals when a store is given an owner, in plain words. */
export function ownerConflictMessage(error: { code?: string; message?: string }): string | null {
  if (error.code !== 'P0409') return null;
  if (error.message === 'STORE_MANAGER_CANNOT_OWN') return 'Remove this account from its current store team before making it a primary owner.';
  if (error.message === 'STORE_ALREADY_OWNED') return 'That account already owns a store.';
  return null;
}

/** Same role and approval the normal approval path sets. */
export async function approveStoreOwner(userId: string) {
  return supabaseAdmin.from('users').update({ role: 'store_owner', is_approved: true, is_rejected: false }).eq('id', userId);
}
