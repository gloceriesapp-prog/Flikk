import { NextResponse } from 'next/server';
import { requireEditor } from '@/lib/auth';
import { InputError, updateProduct } from '@/lib/products';
import { validateInput } from '@/lib/review';
import { isOwnProductPhoto } from '@/lib/images';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { email, denied } = await requireEditor();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: 'Invalid product.' }, { status: 400 });
  const input = validateInput(await request.json().catch(() => null), isOwnProductPhoto);
  if (typeof input === 'string') return NextResponse.json({ error: input }, { status: 400 });
  try {
    return NextResponse.json(await updateProduct(id, input, email));
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: err instanceof InputError ? 400 : 500 });
  }
}
