import tuluDrafts from '../../../../../../packages/localization/drafts/tcy.json';
import { homeContentSources } from '../../../../../../packages/localization/homeContent.cjs';
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import {
  ENGLISH_MESSAGES,
  BUNDLED_MESSAGES,
} from '../../../../../../packages/localization/engine.cjs';
import {
  isLocale,
  FIELDS,
  validateTranslation,
  type Entity,
  type TranslationInput,
} from '../../../../../../packages/localization/config.cjs';
const LIMIT = 100;
async function sources(
  entity: Entity,
  after: string,
  q: string,
): Promise<{ id: string; source: Record<string, string> }[]> {
  if (entity === 'ui') {
    const rows = Object.entries(ENGLISH_MESSAGES)
      .filter(
        ([id, message]) => id > after && (!q || message.toLowerCase().includes(q.toLowerCase())),
      )
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .slice(0, LIMIT + 1);
    return rows.map(([id, message]) => ({ id, source: { message } as Record<string, string> }));
  }
  if (entity === 'home_content') {
    const { data, error } = await supabaseAdmin.from('home_content').select('tab_key,content');
    if (error) throw error;
    return homeContentSources(
      (data ?? []).map((row) => ({ tabKey: row.tab_key, content: row.content })),
    )
      .filter(
        (row) =>
          row.id > after &&
          (!q ||
            Object.values(row.source).some((value) =>
              value.toLowerCase().includes(q.toLowerCase()),
            )),
      )
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      .slice(0, LIMIT + 1);
  }
  if (entity === 'notification') {
    const { NOTIFICATION_SOURCES } =
      await import('../../../../../../packages/localization/notifications.cjs');
    return Object.entries(NOTIFICATION_SOURCES)
      .filter(([id]) => id > after)
      .map(([id, source]) => ({ id, source }));
  }
  const table = {
    product: 'products',
    category: 'categories',
    section: 'home_sections',
    product_option: 'product_options',
    store: 'stores',
    home_tab: 'home_tabs',
  }[entity]!;
  const id = entity === 'section' ? 'key' : 'id';
  const fields =
    entity === 'product' ? 'name,description' : entity === 'section' ? 'title,subtitle' : 'name';
  let query = supabaseAdmin
    .from(table)
    .select(`${id},${fields}`)
    .order(id)
    .limit(LIMIT + 1);
  if (after) query = query.gt(id, after);
  if (q)
    query = query.ilike(
      entity === 'section' ? 'title' : 'name',
      `%${q.replace(/[%_\\]/g, '\\$&')}%`,
    );
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: String((row as unknown as Record<string, unknown>)[id]),
    source: Object.fromEntries(
      fields
        .split(',')
        .map((field) => [field, String((row as unknown as Record<string, unknown>)[field] ?? '')]),
    ),
  }));
}
export async function GET(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  try {
    const url = new URL(request.url),
      entity = (url.searchParams.get('entity') ?? 'ui') as Entity,
      locale = url.searchParams.get('locale') ?? 'kn',
      after = url.searchParams.get('after') ?? '',
      q = url.searchParams.get('q') ?? '';
    if (
      !Object.hasOwn(FIELDS, entity) ||
      !isLocale(locale) ||
      locale === 'en' ||
      after.length > 200 ||
      q.length > 100
    )
      throw new Error('Invalid translation filters.');
    const all = await sources(entity, after, q),
      page = all.slice(0, LIMIT);
    const { data, error } = page.length
      ? await supabaseAdmin
          .from('localization_translations')
          .select('entity_id,source,translated,status,native_reviewed,revision,synonyms')
          .eq('entity', entity)
          .eq('locale', locale)
          .in(
            'entity_id',
            page.map((row) => row.id),
          )
      : { data: [], error: null };
    const pendingMigration = !!error && ['42P01', 'PGRST205'].includes(error.code);
    if (error && !pendingMigration) throw error;
    const rows = page.map((row) => {
      const saved = (data ?? []).find((entry) => entry.entity_id === row.id);
      return {
        ...row,
        saved,
        bundled:
          entity === 'ui'
            ? BUNDLED_MESSAGES[locale][row.id]
              ? { message: BUNDLED_MESSAGES[locale][row.id] }
              : locale === 'tcy' &&
                  (tuluDrafts.messages as Record<string, { source: string; text: string }>)[row.id]
                    ?.source === row.source.message
                ? {
                    message: (
                      tuluDrafts.messages as Record<string, { source: string; text: string }>
                    )[row.id].text,
                  }
                : undefined
            : undefined,
        stale:
          !!saved &&
          Object.entries(row.source).some(([field, value]) => saved.source?.[field] !== value),
      };
    });
    return NextResponse.json(
      { rows, pendingMigration, nextCursor: all.length > LIMIT ? page.at(-1)?.id : null },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json(
      {
        error:
          'Could not load translations. Check that the localization migration has been applied.',
      },
      { status: 503 },
    );
  }
}
export async function POST(request: Request) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  let records: TranslationInput[];
  try {
    if (Number(request.headers.get('content-length') ?? 0) > 2000000)
      throw new Error('Import at most 2 MB at a time.');
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > 2000000)
      throw new Error('Import at most 2 MB at a time.');
    const body = JSON.parse(raw);
    if (
      !body ||
      Object.keys(body).some((key) => key !== 'records') ||
      !Array.isArray(body.records) ||
      body.records.length < 1 ||
      body.records.length > 200
    )
      throw new Error('Save between 1 and 200 translation records at a time.');
    records = body.records.map(validateTranslation);
    if (
      new Set(records.map((row) => `${row.entity}:${row.entityId}:${row.locale}`)).size !==
      records.length
    )
      throw new Error('A batch contains duplicate records.');
    for (const row of records) {
      if (row.entity === 'ui' && ENGLISH_MESSAGES[row.entityId] !== row.source.message)
        throw new Error('The English UI source changed. Reload before translating.');
    }
    // Validate all canonical sources in bounded entity batches, not per row.
    for (const entity of [
      'category',
      'section',
      'product_option',
      'notification',
      'home_content',
    ] as const) {
      const group = records.filter((row) => row.entity === entity);
      if (!group.length) continue;
      let actual: { id: string; source: Record<string, string> }[];
      if (entity === 'notification' || entity === 'home_content') {
        actual = await sources(entity, '', '');
        if (entity === 'home_content') {
          const { data, error } = await supabaseAdmin
            .from('home_content')
            .select('tab_key,content');
          if (error) throw new Error('Could not verify content sources.');
          actual = homeContentSources(
            (data ?? []).map((row) => ({ tabKey: row.tab_key, content: row.content })),
          );
        }
      } else {
        const table = {
            category: 'categories',
            section: 'home_sections',
            product_option: 'product_options',
          }[entity],
          id = entity === 'section' ? 'key' : 'id',
          fields = entity === 'section' ? ['title', 'subtitle'] : ['name'];
        const { data, error } = await supabaseAdmin
          .from(table)
          .select([id, ...fields].join(','))
          .in(
            id,
            group.map((row) => row.entityId),
          );
        if (error) throw new Error('Could not verify source text.');
        actual = (data ?? []).map((value) => {
          const row = value as unknown as Record<string, unknown>;
          return {
            id: String(row[id]),
            source: Object.fromEntries(fields.map((field) => [field, String(row[field] ?? '')])),
          };
        });
      }
      for (const row of group) {
        const current = actual.find((item) => item.id === row.entityId);
        if (
          !current ||
          Object.entries(row.source).some(([field, value]) => current.source[field] !== value)
        )
          throw new Error('English source changed. Reload before translating.');
      }
    }
    // Validate canonical product sources once per batch; no per-record query.
    const productIds = records.filter((row) => row.entity === 'product').map((row) => row.entityId);
    if (
      productIds.some((id) => !/^[-0-9a-f]{36}$/i.test(id)) ||
      records.some((row) => row.entity === 'product' && !row.source.name)
    )
      throw new Error('Invalid product identifier.');
    if (productIds.length) {
      const { data, error } = await supabaseAdmin
        .from('products')
        .select('id,name,description')
        .in('id', productIds);
      if (error) throw new Error('Could not verify product sources.');
      for (const row of records.filter((row) => row.entity === 'product')) {
        const source = data?.find((p) => p.id === row.entityId);
        if (
          !source ||
          Object.entries(row.source).some(
            ([field, value]) => String(source[field as 'name' | 'description'] ?? '') !== value,
          )
        )
          throw new Error('The English product source changed. Reload before translating.');
      }
    }
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Invalid translation import.' },
      { status: 400 },
    );
  }
  const { data, error } = await supabaseAdmin.rpc('save_localization_batch', {
    p_actor: actor.email,
    p_records: records,
  });
  if (error)
    return NextResponse.json(
      {
        error:
          error.code === 'P0431'
            ? 'Translations changed. Reload before saving.'
            : 'Could not save translations. Check the database migration.',
      },
      { status: error.code === 'P0431' ? 409 : 503 },
    );
  return NextResponse.json({ saved: data });
}
