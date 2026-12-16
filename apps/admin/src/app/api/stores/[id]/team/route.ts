import { requireAdmin } from '@/lib/auth/requireAdmin';
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { normalizeOwnerPhone } from '@/lib/storeValidation';
import { findOrCreatePhoneAccount, PhoneAccountError } from '@/lib/phoneAccounts';
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function GET(_request: Request, ctx: RouteContext<'/api/stores/[id]/team'>) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  try {
    const { id } = await ctx.params;
    if (!uuid.test(id)) return NextResponse.json({ error: 'Invalid store ID.' }, { status: 400 });
    const { data: store, error: storeError } = await supabaseAdmin.from('stores').select('owner_user_id').eq('id', id).maybeSingle();
    if (storeError) throw storeError;
    if (!store) return NextResponse.json({ error: 'Store not found.' }, { status: 404 });
    const { data: members, error } = await supabaseAdmin.from('store_memberships').select('user_id, role').eq('store_id', id).eq('is_active', true);
    if (error) throw error;
    const ids = [store.owner_user_id, ...(members ?? []).map(member => member.user_id)];
    const { data: users, error: usersError } = await supabaseAdmin.from('users').select('id, name, phone, expo_push_token, is_approved').in('id', ids);
    if (usersError) throw usersError;
    return NextResponse.json((users ?? []).map(user => ({ id: user.id, name: user.name, phone: user.phone,
      role: user.id === store.owner_user_id ? 'owner' : 'manager',
      pushRegistered: typeof user.expo_push_token === 'string' && /^(ExponentPushToken|ExpoPushToken)\[.+\]$/.test(user.expo_push_token),
      approved: user.is_approved,
    })));
  } catch { return NextResponse.json({ error: 'Could not load store team.' }, { status: 500 }); }
}
// manage_store_member's refusals, in words the admin can act on.
const MEMBER_ERRORS: Record<string, string> = {
  PRIMARY_OWNER_IMMUTABLE: 'That number is this store\'s owner already.',
  ALREADY_STORE_OWNER: 'That number owns another store. One number can run only one store.',
  MEMBER_HAS_ANOTHER_STORE: 'That number is a manager at another store. Remove them there first.',
  INELIGIBLE_MEMBER: 'That number belongs to a rider or admin account. One number can hold only one role.',
  TEAM_LIMIT_REACHED: 'This store already has 20 managers.',
  MEMBER_NOT_FOUND: 'That person is not on this store\'s team.',
};

export async function POST(request: Request, ctx: RouteContext<'/api/stores/[id]/team'>) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  try {
    const { id } = await ctx.params;
    let body: Record<string, unknown>;
    try {
      const parsed: unknown = await request.json();
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return NextResponse.json({ error: 'Invalid team changes.' }, { status: 400 });
      body = parsed as Record<string, unknown>;
    } catch { return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 }); }
    if (!uuid.test(id) || typeof body.active !== 'boolean') return NextResponse.json({ error: 'Invalid team changes.' }, { status: 400 });
    let userId: string;
    let created = false;
    if (body.active) {
      const phone = normalizeOwnerPhone(body.phone);
      if (!phone) return NextResponse.json({ error: 'Enter a valid 10-digit mobile number.' }, { status: 400 });
      // A manager who has never used Gloceries gets an account now; they sign
      // in to the Partner app with this number (OTP) and land in this store.
      const account = await findOrCreatePhoneAccount(phone);
      userId = account.id;
      created = account.created;
    } else {
      if (typeof body.userId !== 'string' || !uuid.test(body.userId)) return NextResponse.json({ error: 'Invalid member.' }, { status: 400 });
      userId = body.userId;
    }
    const { error } = await supabaseAdmin.rpc('manage_store_member', { p_store: id, p_user: userId, p_admin: actor.id, p_active: body.active });
    if (error) {
      const code = Object.keys(MEMBER_ERRORS).find(key => error.message.includes(key));
      if (code) return NextResponse.json({ error: MEMBER_ERRORS[code] }, { status: 409 });
      throw error;
    }
    return NextResponse.json({ ok: true, created });
  } catch (err) {
    if (err instanceof PhoneAccountError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: 'Could not save store team. Please retry.' }, { status: 500 });
  }
}
