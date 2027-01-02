// Gives a "setup pending" store its owner. The store stays closed: opening it
// is the usual switch on the store page.
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { STORE_SELECT } from '@/lib/supabase/stores';
import { missingForGoLive, normalizeOwnerPhone } from '@/lib/storeValidation';
import { approveStoreOwner, findStoreOwner, ownerConflictMessage } from '@/lib/storeOwner';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: Request, ctx: RouteContext<'/api/stores/[id]/owner'>) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return fail('Invalid store ID.', 400);
  const body = (await request.json().catch(() => null)) as { ownerName?: unknown; ownerPhone?: unknown } | null;
  const ownerName = typeof body?.ownerName === 'string' ? body.ownerName.trim() : '';
  const phone = normalizeOwnerPhone(body?.ownerPhone);
  if (!ownerName || ownerName.length > 500) return fail("Enter the owner's name.", 400);
  if (!phone) return fail("Enter the owner's 10-digit mobile number.", 400);

  try {
    const { data: store, error: readError } = await supabaseAdmin.from('stores').select(STORE_SELECT).eq('id', id).maybeSingle();
    if (readError) throw readError;
    if (!store) return fail('Store not found.', 404);
    const row = store as unknown as Record<string, unknown>;
    if (row.owner_user_id) return fail('This store already has an owner.', 409);
    const missing = missingForGoLive({ ...row, owner_name: ownerName });
    if (missing.length) return fail(`Fill these in below and save first: ${missing.join(', ')}.`, 400);

    const owner = await findStoreOwner(phone);
    if ('error' in owner) return fail(owner.error, owner.status);

    // Only if still without an owner, so two admins cannot both assign one.
    const { data: updated, error } = await supabaseAdmin.from('stores')
      .update({ owner_user_id: owner.id, owner_name: ownerName }).eq('id', id).is('owner_user_id', null).select('id').maybeSingle();
    const conflict = error && ownerConflictMessage(error);
    if (conflict) return fail(conflict, 409);
    if (error) throw error;
    if (!updated) return fail('This store already has an owner.', 409);

    const { error: roleError } = await approveStoreOwner(owner.id);
    if (roleError) {
      await supabaseAdmin.from('stores').update({ owner_user_id: null }).eq('id', id);
      throw roleError;
    }
    await supabaseAdmin.from('store_onboarding_drafts').delete().eq('user_id', owner.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Admin add store owner failed', err);
    return fail('Could not add the owner. Please retry.', 500);
  }
}
