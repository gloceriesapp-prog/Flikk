import { NextResponse } from 'next/server';
import { requireEditor } from '@/lib/auth';
import { listOptions } from '@/lib/products';

export async function GET() {
  const { denied } = await requireEditor();
  if (denied) return denied;
  try {
    return NextResponse.json(await listOptions());
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
