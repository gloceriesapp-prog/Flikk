import { NextResponse } from 'next/server';
import { requireEditor } from '@/lib/auth';
import { existingProducts } from '@/lib/products';

// What the chosen store already sells, checked before any photo is uploaded.
export async function POST(request: Request) {
  const { email, denied } = await requireEditor();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { storeId?: unknown } | null;
  if (typeof body?.storeId !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(body.storeId)) {
    return NextResponse.json({ error: 'Choose a store.' }, { status: 400 });
  }
  try {
    return NextResponse.json({ products: await existingProducts(body.storeId, email) });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
