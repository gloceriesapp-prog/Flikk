import { NextResponse } from 'next/server';
import { requireEditor } from '@/lib/auth';
import { db } from '@/lib/supabase';

// Whether "None (keep original)" can be offered (same check as admin).
export async function GET() {
  const { denied } = await requireEditor();
  if (denied) return denied;
  const { data, error } = await db.rpc('product_original_images_enabled');
  return NextResponse.json({ enabled: !error && data === true });
}
