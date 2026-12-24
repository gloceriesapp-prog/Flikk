import { NextResponse } from 'next/server';
import { cleanDealSlug, isDealZoneCoinIcon } from '../../../../../../../packages/home-content/dealZone.js';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { UUID_PATTERN, cleanText, dealZoneFailed } from '../shared';

export async function PUT(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;

  const body = (await request.json().catch(() => null)) as { coins?: Record<string, unknown>[] } | null;
  if (!Array.isArray(body?.coins) || body.coins.length === 0 || body.coins.length > 8) {
    return NextResponse.json({ error: 'Provide between 1 and 8 offer coins.' }, { status: 400 });
  }

  for (let i = 0; i < body.coins.length; i += 1) {
    const coin = body.coins[i];
    const id = typeof coin?.id === 'string' ? coin.id : '';
    const label = cleanText(coin?.label, 32);
    const badgeText = cleanText(coin?.badgeText, 8);
    if (!label || !badgeText) {
      return NextResponse.json({ error: 'Every offer coin needs a label and short badge text.' }, { status: 400 });
    }
    const row = {
      label,
      badge_text: badgeText,
      icon_key: isDealZoneCoinIcon(coin?.iconKey) ? coin.iconKey : 'percent',
      target_slug: cleanDealSlug(coin?.targetSlug) || null,
      enabled: coin?.enabled !== false,
      sort_index: i,
      updated_at: new Date().toISOString(),
    };

    const res = UUID_PATTERN.test(id)
      ? await supabaseAdmin.from('deal_zone_coins').update(row).eq('id', id)
      : await supabaseAdmin.from('deal_zone_coins').insert(row);
    if (res.error) return dealZoneFailed('save offer coins', res.error);
  }

  return NextResponse.json({ ok: true });
}
