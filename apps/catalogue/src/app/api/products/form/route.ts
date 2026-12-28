// Saves the shared Add product form. Prices are checked and computed here, and
// the product always waits for admin approval (editorPolicy).
import { NextResponse } from 'next/server';
import { requireEditor } from '@/lib/auth';
import { isOwnProductPhoto } from '@/lib/images';
import { db } from '@/lib/supabase';
import { catalogueErrorStatus } from '../../../../../../../packages/product-form/src/server/catalogueSave';
import { createProductRecord, editorPolicy } from '../../../../../../../packages/product-form/src/server/createProduct';

export async function POST(request: Request) {
  const { email, denied } = await requireEditor();
  if (denied) return denied;
  const body = await request.json().catch(() => null);
  try {
    const id = await createProductRecord(db, body, editorPolicy(email, isOwnProductPhoto));
    return NextResponse.json({ id }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Could not save this product.' }, { status: catalogueErrorStatus(err) });
  }
}
