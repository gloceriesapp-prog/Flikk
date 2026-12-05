// Record a store payout the founder already sent (GPay / UPI / bank transfer).
// Multipart: amount (rupees), mode, utr, paidAt (ISO), note, idempotencyKey,
// screenshot (JPEG/PNG/WebP, ≤ 5 MB, checked by its bytes).
// The screenshot goes to the private payout-proofs bucket first; then
// record_store_payout re-checks everything under a store lock (amount ≤
// payable, unique UTR, path inside this store's folder, idempotency). If the
// database refuses, the uploaded file is removed again.
import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isUuid } from '@/lib/orders/adminActor';
import { PAYOUT_MODES, PROOF_BUCKET, PROOF_MAX_BYTES, imageExtension, ledgerErrorMessage, rupeesToPaise, type PayoutMode } from '@/lib/storeLedger';

const CONTENT_TYPE = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const;

export async function POST(request: Request, { params }: { params: Promise<{ storeId: string }> }) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const { storeId } = await params;
  if (!isUuid(storeId)) return NextResponse.json({ error: 'Unknown store.' }, { status: 404 });

  const form = await request.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: 'Send the payout form.' }, { status: 400 });
  const amountPaise = rupeesToPaise(form.get('amount'));
  const mode = String(form.get('mode') ?? '');
  const utr = String(form.get('utr') ?? '').trim();
  const paidAt = String(form.get('paidAt') ?? '');
  const note = String(form.get('note') ?? '').trim().slice(0, 500);
  const key = String(form.get('idempotencyKey') ?? '');
  const file = form.get('screenshot');

  if (amountPaise === null || amountPaise <= 0) return NextResponse.json({ error: 'Enter the amount you sent, in rupees.' }, { status: 400 });
  if (!(PAYOUT_MODES as readonly string[]).includes(mode)) return NextResponse.json({ error: 'Choose how the money was sent.' }, { status: 400 });
  if (!Number.isFinite(Date.parse(paidAt))) return NextResponse.json({ error: 'Enter when you sent the payment.' }, { status: 400 });
  if (!/^[A-Za-z0-9-]{8,200}$/.test(key)) return NextResponse.json({ error: 'Reload the page and try again.' }, { status: 400 });
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: 'Attach the payment screenshot.' }, { status: 400 });
  if (file.size > PROOF_MAX_BYTES) return NextResponse.json({ error: 'The screenshot must be 5 MB or smaller.' }, { status: 400 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = imageExtension(bytes);
  if (!ext) return NextResponse.json({ error: 'The screenshot must be a JPEG, PNG or WebP image.' }, { status: 400 });

  // A retried submit returns the payout it already recorded, without a second upload.
  const prior = await supabaseAdmin.from('store_payouts').select('id').eq('idempotency_key', key).maybeSingle();
  if (prior.data) {
    return replay(storeId, amountPaise, mode as PayoutMode, utr, paidAt, note, actor.email, key);
  }

  const path = `${storeId}/${randomUUID()}.${ext}`;
  const upload = await supabaseAdmin.storage.from(PROOF_BUCKET).upload(path, bytes, { contentType: CONTENT_TYPE[ext], upsert: false });
  if (upload.error) return NextResponse.json({ error: 'Could not save the screenshot. Try again.' }, { status: 502 });

  const { data, error } = await supabaseAdmin.rpc('record_store_payout', {
    p_store: storeId, p_amount_paise: amountPaise, p_mode: mode, p_utr: utr, p_paid_at: new Date(paidAt).toISOString(),
    p_proof_path: path, p_note: note || null, p_admin_email: actor.email, p_idempotency_key: key,
  });
  if (error || (data as { replayed?: boolean } | null)?.replayed) {
    await supabaseAdmin.storage.from(PROOF_BUCKET).remove([path]);
  }
  if (error) {
    const message = ledgerErrorMessage(error);
    return NextResponse.json({ error: message ?? 'Could not record the payout.' }, { status: message ? 409 : 500 });
  }
  return NextResponse.json(data);
}

async function replay(storeId: string, amountPaise: number, mode: PayoutMode, utr: string, paidAt: string, note: string, email: string, key: string) {
  const { data, error } = await supabaseAdmin.rpc('record_store_payout', {
    p_store: storeId, p_amount_paise: amountPaise, p_mode: mode, p_utr: utr, p_paid_at: new Date(paidAt).toISOString(),
    p_proof_path: `${storeId}/00000000-0000-4000-8000-000000000000.jpg`, p_note: note || null, p_admin_email: email, p_idempotency_key: key,
  });
  if (error) {
    const message = ledgerErrorMessage(error);
    return NextResponse.json({ error: message ?? 'Could not record the payout.' }, { status: message ? 409 : 500 });
  }
  return NextResponse.json(data);
}
