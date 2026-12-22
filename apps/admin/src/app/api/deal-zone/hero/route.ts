import { NextResponse } from 'next/server';
import { normalizeDealZoneHero } from '../../../../../../../packages/home-content/dealZone.js';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { dealZoneFailed } from '../shared';

const HERO_COPY_KEY = 'dealZone.hero';

export async function PUT(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;

  const body = await request.json().catch(() => null);
  const hero = normalizeDealZoneHero(body);

  const existing = await supabaseAdmin.from('app_content').select('copy').eq('id', true).maybeSingle();
  if (existing.error) return dealZoneFailed('load app content', existing.error);

  const currentCopy = existing.data?.copy && typeof existing.data.copy === 'object' && !Array.isArray(existing.data.copy)
    ? (existing.data.copy as Record<string, unknown>)
    : {};

  const nextCopy = { ...currentCopy, [HERO_COPY_KEY]: hero };
  const updated = await supabaseAdmin.from('app_content').upsert({ id: true, copy: nextCopy });
  if (updated.error) return dealZoneFailed('save Deal Zone hero', updated.error);

  return NextResponse.json({ ok: true, hero });
}
