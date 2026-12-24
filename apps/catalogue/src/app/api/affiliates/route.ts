// Affiliates list + create. Same data and rules as admin's /api/affiliates.
import { NextResponse } from 'next/server';
import { requireEditor } from '@/lib/auth';
import { AffiliateInputError, createAffiliate, listAffiliates } from '@/lib/affiliates';

const fail = (err: unknown) => err instanceof AffiliateInputError
  ? NextResponse.json({ error: err.message }, { status: err.status })
  : NextResponse.json({ error: 'Could not load affiliates.' }, { status: 500 });

export async function GET() {
  const { denied } = await requireEditor();
  if (denied) return denied;
  try {
    return NextResponse.json({ affiliates: await listAffiliates() });
  } catch (err) { console.error('affiliates list failed', err); return fail(err); }
}

export async function POST(request: Request) {
  const { email, denied } = await requireEditor();
  if (denied) return denied;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  try {
    return NextResponse.json(await createAffiliate(body, email), { status: 201 });
  } catch (err) {
    if (!(err instanceof AffiliateInputError)) console.error('affiliate create failed', err);
    return err instanceof AffiliateInputError ? fail(err) : NextResponse.json({ error: 'Could not create the affiliate.' }, { status: 500 });
  }
}
