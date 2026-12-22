// The full bank account number of one payee, for the admin about to pay.
// Stored encrypted (migration 20261206090000); payout_account_number()
// decrypts it and writes an audit row. [id] = stores.id or riders.user_id.
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { parseKindAndId } from '@/lib/payoutValidation';

export async function GET(_request: Request, context: { params: Promise<{ kind: string; id: string }> }) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const headers = { 'Cache-Control': 'private, no-store' };
  const { kind, id } = await context.params;
  const target = parseKindAndId(kind, id);
  if (!target) return NextResponse.json({ error: 'Invalid payee.' }, { status: 400, headers });
  const { data, error } = await supabaseAdmin.rpc('payout_account_number', { p_kind: target.kind, p_id: target.id, p_admin_email: actor.email });
  if (error) return NextResponse.json({ error: 'Could not read the account number.' }, { status: 500, headers });
  if (!data) return NextResponse.json({ error: 'No bank account on file.' }, { status: 404, headers });
  return NextResponse.json({ accountNumber: data }, { headers });
}
