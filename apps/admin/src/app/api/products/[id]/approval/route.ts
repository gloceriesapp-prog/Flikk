// Approve/reject one pending product (a partner's or a catalogue editor's).
// Separate from PATCH /api/products/[id], which rewrites the product; the checks
// and the record of who decided live in the database (lib/productReview.ts).
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { reviewProduct } from '@/lib/productReview';

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;

  try {
    const { approve, reason } = (await request.json()) as { approve?: unknown; reason?: unknown };
    if (typeof approve !== 'boolean') return NextResponse.json({ error: 'Choose approve or reject.' }, { status: 400 });
    const problem = await reviewProduct(id, approve, typeof reason === 'string' ? reason.slice(0, 500) : null, actor.email);
    if (problem) return NextResponse.json({ error: problem }, { status: 409 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not update approval status.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
