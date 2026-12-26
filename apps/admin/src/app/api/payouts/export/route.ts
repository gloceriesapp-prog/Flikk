// The pending-payouts CSV is built in the browser, so the page asks here first:
// no record, no file.
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { recordAdminAudit } from '@/lib/audit';

export async function POST(request: Request) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { week?: unknown; rows?: unknown } | null;
  try {
    await recordAdminAudit(actor, 'export', 'payouts_csv', null, {
      week: typeof body?.week === 'string' ? body.week.slice(0, 20) : null,
      rows: Number.isSafeInteger(body?.rows) ? body!.rows : null,
    });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 503 });
  }
  return NextResponse.json({ ok: true });
}
