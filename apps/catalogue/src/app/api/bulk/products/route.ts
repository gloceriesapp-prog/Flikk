import { NextResponse } from 'next/server';
import { requireEditor } from '@/lib/auth';
import { bulkRequest } from '@/lib/bulk';
import { isOwnProductPhoto } from '@/lib/images';
import { createBulkProduct, InputError } from '@/lib/products';
import { validateInput } from '@/lib/review';

// One product of a bulk upload per request, so one failure stops only itself.
export async function POST(request: Request) {
  const { email, denied } = await requireEditor();
  if (denied) return denied;
  const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
  const parsed = bulkRequest(await request.json().catch(() => null));
  if (typeof parsed === 'string') return fail(parsed);
  const input = validateInput(parsed.fields, isOwnProductPhoto);
  if (typeof input === 'string') return fail(input);
  try {
    const saved = await createBulkProduct(input, parsed.stocks, parsed.defaulted, parsed.nameKn, email, parsed.details);
    if (!saved.created && !saved.mine) return fail('This store already has a product with that name.', 409);
    return NextResponse.json(saved, { status: saved.created ? 201 : 200 });
  } catch (err) {
    return fail(err instanceof Error ? err.message : 'Could not save the product.', err instanceof InputError ? 400 : 500);
  }
}
