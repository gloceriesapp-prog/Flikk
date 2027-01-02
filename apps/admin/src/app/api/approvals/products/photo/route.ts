// One decision from the Compare screen: approve, reject or publish a queued
// photo, with the chosen photo on the ticked listings. decide_product_photo()
// (migration 20261231100000) does all of it or none, and keeps replaced photos.
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { isStoredPhoto } from '@/lib/productDuplicates';
import { supabaseAdmin } from '@/lib/supabase/admin';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const isId = (value: unknown): value is string => typeof value === 'string' && UUID.test(value);

type Body = { productId?: unknown; action?: unknown; sourceId?: unknown; targetIds?: unknown; expected?: unknown };

export async function POST(request: Request) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as Body | null;
  const action = body?.action;
  const targets = Array.isArray(body?.targetIds) ? [...new Set(body.targetIds)] : null;
  if (!isId(body?.productId) || !isId(body.sourceId) || !targets || targets.length > 50 || !targets.every(isId)
    || (action !== 'approve' && action !== 'reject' && action !== 'image')) {
    return NextResponse.json({ error: 'Choose a photo and up to 50 listings.' }, { status: 400 });
  }
  // The cover and gallery the admin looked at; the database refuses any other.
  const expected = Array.isArray(body.expected) && body.expected.length <= 10 && body.expected.every((u): u is string => typeof u === 'string') ? body.expected : [];
  const bases = [process.env.R2_PUBLIC_BASE_URL, `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public`];
  const copies = targets.length > 0 || body.sourceId !== body.productId;
  if (copies && !(expected.length && expected.every(url => isStoredPhoto(url, bases)))) {
    return NextResponse.json({ error: 'That photo is not in our storage, so it cannot be copied. Upload it again with Edit.' }, { status: 400 });
  }
  const { error } = await supabaseAdmin.rpc('decide_product_photo', {
    p_product: body.productId, p_action: action, p_source: body.sourceId, p_targets: targets, p_expected: expected, p_actor: actor.email,
  });
  if (error) {
    const message = error.code === 'P0400' ? error.message
      : error.code === 'PGRST202' ? 'This needs the latest database update (migration 20261231100000).'
        : 'Could not save that. Please retry.';
    return NextResponse.json({ error: message }, { status: error.code === 'P0400' ? 409 : 500 });
  }
  return NextResponse.json({ ok: true });
}
