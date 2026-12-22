import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isLocale } from '../../../../../../../packages/localization/config.cjs';
export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { data, error } = await supabaseAdmin
    .from('localization_dictionary')
    .select('term,canonical,locale,native_reviewed,updated_at')
    .order('term')
    .limit(500);
  return error
    ? NextResponse.json(
        { error: 'Dictionary requires the localization migration.' },
        { status: 503 },
      )
    : NextResponse.json({ rows: data }, { headers: { 'Cache-Control': 'no-store' } });
}
export async function POST(request: Request) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  let body;
  try {
    body = await request.json();
    if (
      !body ||
      Object.keys(body).some(
        (key) => !['term', 'canonical', 'locale', 'nativeReviewed'].includes(key),
      ) ||
      typeof body.term !== 'string' ||
      typeof body.canonical !== 'string' ||
      !isLocale(body.locale) ||
      [body.term, body.canonical].some((s) => s.trim().length < 2 || s.length > 100) ||
      (body.locale === 'tcy' && body.nativeReviewed !== true)
    )
      throw new Error();
  } catch {
    return NextResponse.json(
      { error: 'Enter a term, its English equivalent, and confirm native review for Tulu.' },
      { status: 400 },
    );
  }
  const { error } = await supabaseAdmin.rpc('save_localization_dictionary', {
    p_actor: actor.email,
    p_term: body.term.normalize('NFC').trim().toLowerCase(),
    p_canonical: body.canonical.normalize('NFC').trim().toLowerCase(),
    p_locale: body.locale,
    p_native_reviewed: body.nativeReviewed === true,
  });
  return error
    ? NextResponse.json({ error: 'Could not save the search term.' }, { status: 503 })
    : NextResponse.json({ ok: true });
}
