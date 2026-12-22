// A five-minute link to one payout's payment screenshot (private bucket).
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isUuid } from '@/lib/orders/adminActor';
import { PROOF_BUCKET } from '@/lib/storeLedger';

export async function GET(_req: Request, { params }: { params: Promise<{ storeId: string; payoutId: string }> }) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { storeId, payoutId } = await params;
  if (!isUuid(storeId) || !isUuid(payoutId)) return NextResponse.json({ error: 'Unknown payout.' }, { status: 404 });
  const { data, error } = await supabaseAdmin.from('store_payouts').select('proof_path').eq('id', payoutId).eq('store_id', storeId).maybeSingle();
  if (error) return NextResponse.json({ error: 'Could not load the payout.' }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'Unknown payout.' }, { status: 404 });
  const link = await supabaseAdmin.storage.from(PROOF_BUCKET).createSignedUrl(data.proof_path, 300);
  if (link.error || !link.data?.signedUrl) return NextResponse.json({ error: 'Could not open the screenshot.' }, { status: 502 });
  return NextResponse.json({ url: link.data.signedUrl }, { headers: { 'Cache-Control': 'no-store' } });
}
