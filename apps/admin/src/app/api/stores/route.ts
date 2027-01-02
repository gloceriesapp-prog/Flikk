import { requireAdmin } from '@/lib/auth/requireAdmin';
// Admin "Add store" — see lib/storeValidation.ts's note. Same end state as
// approving a partner application: the store is owned by the existing
// account with that phone, which becomes an approved store_owner. Refused if
// the account already owns a store (also enforced by migration 110's
// stores_one_per_owner trigger) or belongs to a rider/admin. Without an owner
// phone the store is added closed and hidden; see api/stores/[id]/owner.

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { STORE_SELECT, mapRowToStore, type StoreRow } from '@/lib/supabase/stores';
import { isSetupPending, normalizeOwnerPhone, toStoreRow, validateStoreInput, type StoreWriteInput } from '@/lib/storeValidation';
import { approveStoreOwner, findStoreOwner, ownerConflictMessage } from '@/lib/storeOwner';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const body = await request.json().catch(() => null);

  const input: Partial<StoreWriteInput> = body ?? {};
  try {
    validateStoreInput(input);
  } catch (err) {
    return fail(err instanceof Error ? err.message : 'Invalid store details.', 400);
  }

  try {
    // No owner phone: the store is saved as "setup pending", with no account touched.
    let ownerId: string | null = null;
    if (!isSetupPending(input)) {
      const owner = await findStoreOwner(normalizeOwnerPhone(input.ownerPhone)!);
      if ('error' in owner) return fail(owner.error, owner.status);
      ownerId = owner.id;
    }

    const { data: zones, error: zoneError } = await supabaseAdmin.from('zones').select('id').eq('is_active', true);
    if (zoneError) throw zoneError;
    if (!zones?.length) return fail('No active zone configured. Activate a zone first.', 400);
    const zone = input.zoneId ? zones.find((z) => z.id === input.zoneId) : zones.length === 1 ? zones[0] : undefined;
    if (!zone) return fail(input.zoneId ? 'Pick an active zone.' : 'Several zones are active — choose the store’s zone.', 400);

    const { data, error } = await supabaseAdmin.from('stores').insert(toStoreRow(input, ownerId, zone.id)).select(STORE_SELECT).single();
    const conflict = error && ownerConflictMessage(error);
    if (conflict) return fail(conflict, 409);
    if (error?.code === '23502' && ownerId === null) return fail('Adding a store without an owner needs the latest database update (migration 20261230160000).', 409);
    if (error) throw error;

    if (ownerId) {
      const { error: roleError } = await approveStoreOwner(ownerId);
      if (roleError) {
        await supabaseAdmin.from('stores').delete().eq('id', (data as { id: string }).id);
        throw roleError;
      }
      // Nothing left to resume into once the real store exists (as in approval).
      await supabaseAdmin.from('store_onboarding_drafts').delete().eq('user_id', ownerId);
    }

    return NextResponse.json(mapRowToStore(data as unknown as StoreRow));
  } catch (err) {
    console.error('Admin add store failed', err);
    return fail('Could not add the store. Please retry.', 500);
  }
}

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { data, error } = await supabaseAdmin.from('stores').select(STORE_SELECT).order('name');
  if (error) {
    console.error('Admin stores read failed', error);
    return NextResponse.json({ error: 'Could not load stores.' }, { status: 500 });
  }
  return NextResponse.json((data as unknown as StoreRow[]).map(mapRowToStore));
}
