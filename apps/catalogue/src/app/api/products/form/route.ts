// Saves the shared Add product form. Prices are checked and computed here, and
// the product always waits for admin approval (editorPolicy).
import { NextResponse } from 'next/server';
import { requireEditor } from '@/lib/auth';
import { isOwnProductPhoto } from '@/lib/images';
import { db } from '@/lib/supabase';
import { catalogueErrorStatus } from '../../../../../../../packages/product-form/src/server/catalogueSave';
import { createProductRecord, editorPolicy } from '../../../../../../../packages/product-form/src/server/createProduct';

// The Kannada name from Add JSON. The product is already saved, so a failure
// here is a warning, not an error that would invite adding it twice.
async function saveKannadaName(id: string, body: { name?: unknown; nameKn?: unknown } | null, email: string): Promise<string | undefined> {
  const name = typeof body?.nameKn === 'string' ? body.nameKn.trim() : '';
  if (!name) return undefined;
  const failed = 'Added, but the Kannada name was not saved. Ask admin to add it.';
  if (name.length > 200 || !/[\u0C80-\u0CFF]/.test(name)) return failed;
  const { error } = await db.rpc('save_localization_batch', {
    p_actor: email,
    p_records: [{
      entity: 'product', entityId: id, locale: 'kn', source: { name: String(body?.name ?? '').trim() }, text: { name },
      synonyms: [], status: 'published', nativeReviewed: false, origin: 'human', expectedRevision: 0,
    }],
  });
  return error ? failed : undefined;
}

export async function POST(request: Request) {
  const { email, denied } = await requireEditor();
  if (denied) return denied;
  const body = await request.json().catch(() => null);
  try {
    const id = await createProductRecord(db, body, editorPolicy(email, isOwnProductPhoto));
    const warning = await saveKannadaName(id, body, email);
    return NextResponse.json({ id, warning }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Could not save this product.' }, { status: catalogueErrorStatus(err) });
  }
}
