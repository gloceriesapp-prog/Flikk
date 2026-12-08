// Worker queue: keeps every approved product's Kannada title published.
//
//   no Kannada title, or the English name changed since it was made
//     -> 1. exact match in drafts/kn-product-names.json (free, offline)
//     -> 2. else Claude (productNameTranslator), when ANTHROPIC_API_KEY is set
//     -> validated (numbers/size kept, Kannada script) -> published as
//        'auto-translate' through save_localization_batch (search terms too)
//   current translation (anyone's, incl. an admin's correction) -> untouched
//
// Not native reviewed: admins can correct any title in Translations. Products
// without a valid Kannada title keep showing English (the app's fallback).
import { createRequire } from 'node:module';
import { supabase } from '../db/supabase.js';
import { logger } from '../lib/logger.js';
import { productsNeedingKannada, validKannadaName, type NeedsKannada, type SavedKannada } from './productNameRules.js';
import { translateProductNames, translatorConfigured } from './productNameTranslator.js';

const require = createRequire(import.meta.url);
const { names: DRAFTS } = require('../../../packages/localization/drafts/kn-product-names.json') as { names: Record<string, string> };

export const ACTOR = 'auto-translate';
const RUN_EVERY_MS = 10 * 60_000;
const PAGE = 1000;
const PER_RUN = 100; // dictionary hits are free; caps one run's DB writes
const CLAUDE_PER_RUN = 40;
const CLAUDE_BATCH = 20;
let nextRunAt = 0;
// ponytail: per-process memory; a restart retries sooner, which is harmless.
const failedUntil = new Map<string, number>();
const RETRY_FAILED_MS = 24 * 3600_000;

async function readAll<T>(read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await read(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE) return rows;
  }
}

export async function findProductsNeedingKannada(): Promise<NeedsKannada[]> {
  const products = await readAll<{ id: string; name: string }>((from, to) =>
    supabase.from('products').select('id,name').eq('approval_status', 'approved').order('id').range(from, to));
  const saved = await readAll<{ entity_id: string; source: { name?: string } | null; revision: number }>((from, to) =>
    supabase.from('localization_translations').select('entity_id,source,revision')
      .eq('entity', 'product').eq('locale', 'kn').order('entity_id').range(from, to));
  return productsNeedingKannada(products, saved.map((row): SavedKannada => ({
    entityId: row.entity_id, sourceName: row.source?.name, revision: row.revision,
  })));
}

// Dictionary first, then Claude for the rest, both validated.
export async function kannadaNamesFor(todo: readonly NeedsKannada[], translate = translateProductNames, now = Date.now()): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const rest: string[] = [];
  for (const { name } of todo) {
    if (validKannadaName(name, DRAFTS[name])) out.set(name, DRAFTS[name]);
    else rest.push(name);
  }
  // A title Claude got wrong is not re-sent (and re-billed) for a day.
  const asked = [...new Set(rest)].filter(name => (failedUntil.get(name) ?? 0) <= now).slice(0, CLAUDE_PER_RUN);
  for (let i = 0; i < asked.length; i += CLAUDE_BATCH) {
    const batch = asked.slice(i, i + CLAUDE_BATCH);
    try {
      const answers = await translate(batch);
      for (const english of batch) {
        const kannada = answers.get(english);
        if (validKannadaName(english, kannada)) out.set(english, kannada);
        else failedUntil.set(english, now + RETRY_FAILED_MS);
      }
    } catch (err) {
      logger.warn({ err, count: batch.length }, 'Kannada product-name translation failed; English stays');
    }
  }
  return out;
}

export function resetProductNameTranslations() { nextRunAt = 0; failedUntil.clear(); }

export async function runProductNameTranslations(shouldStop: () => boolean = () => false, now = Date.now()) {
  if (now < nextRunAt) return { more: false };
  const all = await findProductsNeedingKannada();
  // Without Claude, only dictionary names can be filled; skip the rest quietly.
  const todo = (translatorConfigured() ? all : all.filter(p => validKannadaName(p.name, DRAFTS[p.name]))).slice(0, PER_RUN);
  const kannada = await kannadaNamesFor(todo, translateProductNames, now);
  let published = 0;
  for (const product of todo) {
    if (shouldStop()) break;
    const text = kannada.get(product.name);
    if (!text) continue;
    const { error } = await supabase.rpc('save_localization_batch', {
      p_actor: ACTOR,
      p_records: [{
        entity: 'product', entityId: product.id, locale: 'kn', source: { name: product.name }, text: { name: text },
        status: 'published', nativeReviewed: false, expectedRevision: product.expectedRevision,
      }],
    });
    // P0431: an admin saved it or the name changed meanwhile; next run re-checks.
    if (error && error.code !== 'P0431') throw error;
    if (!error) published += 1;
  }
  if (published) logger.info({ published, pending: all.length - published }, 'Published Kannada product names');
  const more = todo.length === PER_RUN && published > 0 && !shouldStop();
  nextRunAt = more ? 0 : now + RUN_EVERY_MS;
  return { more };
}
