import { NextResponse } from 'next/server';
import { requireEditor } from '@/lib/auth';
import { InputError, createProduct, listProducts } from '@/lib/products';
import { validateInput } from '@/lib/review';
import { isOwnProductPhoto } from '@/lib/images';

export async function GET(request: Request) {
  const { denied } = await requireEditor();
  if (denied) return denied;
  const p = new URL(request.url).searchParams;
  try {
    return NextResponse.json(await listProducts({
      storeId: p.get('store') || undefined, category: p.get('category') || undefined,
      status: p.get('status') || undefined, q: p.get('q')?.slice(0, 80) || undefined, page: Number(p.get('page')) || 0,
    }));
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { email, denied } = await requireEditor();
  if (denied) return denied;
  const input = validateInput(await request.json().catch(() => null), isOwnProductPhoto);
  if (typeof input === 'string') return NextResponse.json({ error: input }, { status: 400 });
  try {
    return NextResponse.json({ product: await createProduct(input, email) }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: err instanceof InputError ? 400 : 500 });
  }
}
