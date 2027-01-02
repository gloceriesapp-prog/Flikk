import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { readCampaigns, writeCampaignsToCopy } from '../../../../../../packages/home-content/campaignCards.js';
import { readDealGrid, readWelcomeStyle, writeDealGridToCopy } from '../../../../../../packages/home-content/dealGrid.js';
import { readFestivePanel, writeFestivePanelToCopy } from '../../../../../../packages/home-content/festivePanel.js';

export const dynamic = 'force-dynamic';

const readContent = () => supabaseAdmin.from('app_content').select('copy, updated_at').eq('id', true).maybeSingle();
const asCopy = (value: unknown) => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, string>) : {});

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { data, error } = await readContent();
  if (error) return NextResponse.json({ error: 'Could not load the panel.' }, { status: 500 });
  return NextResponse.json({ panel: readFestivePanel(asCopy(data?.copy)), campaigns: readCampaigns(asCopy(data?.copy)), grid: readDealGrid(asCopy(data?.copy)), style: readWelcomeStyle(asCopy(data?.copy)), updatedAt: data?.updated_at ?? null }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PUT(request: Request) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const body: unknown = await request.json().catch(() => null);
  const { data: current, error } = await readContent();
  if (error) return NextResponse.json({ error: 'Could not read current app content.' }, { status: 500 });
  const revision = request.headers.get('X-Content-Revision');
  const changed = NextResponse.json({ error: 'App content changed in another tab. Reload before saving.' }, { status: 409 });
  if (revision && revision !== 'new' && current?.updated_at && revision !== current.updated_at) return changed;

  // Campaign cards and the deal grid ride along; a save without them leaves them as they are.
  const { campaigns, grid, style, ...panelInput } = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  let result;
  let saving;
  let dealing;
  try {
    result = writeFestivePanelToCopy(asCopy(current?.copy), panelInput);
    // The chosen style is what switches the campaign cards on.
    saving = campaigns === undefined ? undefined : writeCampaignsToCopy(result.copy, { ...(campaigns as object), enabled: style === 'campaigns' });
    if (saving) result = { ...result, copy: saving.copy };
    dealing = grid === undefined ? undefined : writeDealGridToCopy(result.copy, grid, style);
    if (dealing) result = { ...result, copy: dealing.copy };
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Invalid panel.' }, { status: 400 });
  }
  if (new TextEncoder().encode(JSON.stringify(result.copy)).length >= 60_000) {
    return NextResponse.json({ error: 'App content copy budget exceeded.' }, { status: 400 });
  }
  const now = new Date().toISOString();
  const write = current
    ? supabaseAdmin.from('app_content').update({ copy: result.copy, updated_at: now, updated_by: actor.id }).eq('id', true).eq('updated_at', current.updated_at)
    : supabaseAdmin.from('app_content').insert({ id: true, copy: result.copy, about_title: 'About Gloceries', about_body: '', updated_at: now, updated_by: actor.id });
  const { data: saved, error: saveError } = await write.select('updated_at').maybeSingle();
  if (saveError) return NextResponse.json({ error: 'Could not save the panel.' }, { status: 500 });
  if (!saved) return changed;
  return NextResponse.json({ panel: result.panel, campaigns: saving?.campaigns, grid: dealing?.grid, style, updatedAt: saved.updated_at });
}
