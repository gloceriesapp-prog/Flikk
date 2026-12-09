import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  fieldsFor,
  type Entity,
  type Locale,
} from '../../../../../../packages/localization/config.cjs';
export interface ContentTarget {
  entity: Exclude<Entity, 'ui'>;
  entityId: string;
}
export interface ContentTranslation extends ContentTarget {
  source: Record<string, string>;
  text: Record<string, string>;
  revision: number;
}
type Fetcher = (locale: Locale, targets: ContentTarget[]) => Promise<ContentTranslation[]>;
let fetcher: Fetcher | undefined;
const records = new Map<string, ContentTranslation>();
const attempted = new Map<string, number>();
const retries = new Map<string, number>();
const listeners = new Map<string, Set<() => void>>();
const pending = new Map<Locale, Map<string, ContentTarget>>();
const key = (locale: Locale, entity: string, id: string) => `${locale}:${entity}:${id}`;
let timer: ReturnType<typeof setTimeout> | undefined,
  running = false,
  persistTimer: ReturnType<typeof setTimeout> | undefined;
const MAX_RECORDS = 1500;
const MAX_PERSIST_CHARS = 400000;
export function configureContentTranslations(value: Fetcher) {
  fetcher = value;
  void drain();
  return () => {
    if (fetcher === value) fetcher = undefined;
  };
}
export function subscribeContent(locale: Locale, entity: Entity, id: string, listener: () => void) {
  const k = key(locale, entity, id);
  let set = listeners.get(k);
  if (!set) {
    set = new Set();
    listeners.set(k, set);
  }
  set.add(listener);
  return () => {
    set!.delete(listener);
    if (!set!.size) listeners.delete(k);
  };
}
export function contentRevision(locale: Locale, entity: Entity, id: string) {
  return records.get(key(locale, entity, id))?.revision ?? 0;
}
export function contentText(
  locale: Locale,
  entity: Entity,
  id: string,
  field: string,
  source: string,
): string {
  if (locale === 'en') return source;
  const value = records.get(key(locale, entity, id));
  return value?.source[field] === source && value.text[field]?.trim() ? value.text[field] : source;
}
function notify(k: string) {
  listeners.get(k)?.forEach((listener) => listener());
}
function install(locale: Locale, rows: ContentTranslation[]) {
  for (const row of rows) {
    if (
      !row ||
      !fieldsFor(row.entity) ||
      String(row.entity) === 'ui' ||
      typeof row.entityId !== 'string' ||
      !row.source ||
      !row.text ||
      !Number.isSafeInteger(row.revision) ||
      Object.values(row.source).some((v) => typeof v !== 'string' || v.length > 10000) ||
      Object.values(row.text).some((v) => typeof v !== 'string' || v.length > 10000)
    )
      continue;
    const k = key(locale, row.entity, row.entityId),
      previous = records.get(k);
    if (previous && previous.revision > row.revision) continue;
    records.delete(k);
    records.set(k, row);
    if (JSON.stringify(previous) !== JSON.stringify(row)) notify(k);
  }
  while (records.size > MAX_RECORDS) {
    const k = records.keys().next().value!;
    records.delete(k);
    attempted.delete(k);
    notify(k);
  }
}
export async function hydrateContentTranslations(locale: Locale) {
  if (locale === 'en') return;
  try {
    const raw = await AsyncStorage.getItem(`gloceries-translations-v1:${locale}`);
    if (raw && raw.length <= MAX_PERSIST_CHARS) {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) install(locale, parsed);
    }
  } catch {
    /* English remains available offline. */
  }
}
function persist() {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = undefined;
    // A bounded working set, not a download of 12,000 catalogue records.
    for (const locale of ['kn', 'tcy', 'hi'] as const) {
      const rows: ContentTranslation[] = [];
      let bytes = 2;
      for (const [k, row] of [...records].reverse()) {
        if (!k.startsWith(locale + ':')) continue;
        const size = JSON.stringify(row).length + 1;
        if (size > 20000 || bytes + size > MAX_PERSIST_CHARS) continue;
        rows.push(row);
        bytes += size;
      }
      void AsyncStorage.setItem(`gloceries-translations-v1:${locale}`, JSON.stringify(rows)).catch(
        () => {},
      );
    }
  }, 1500);
}
export function activateContentLocale(locale: Locale) {
  for (const [code,queue] of pending) if(code!==locale){queue.clear();pending.delete(code);}
}
export function requestContent(locale: Locale, targets: ContentTarget[], prefetch = false) {
  if (locale === 'en') return;
  let queue = pending.get(locale);
  if (!queue) {
    queue = new Map();
    pending.set(locale, queue);
  }
  for (const target of targets) {
    const k = key(locale, target.entity, target.entityId);
    if (!/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,199}$/.test(target.entityId)) continue;
    if ((attempted.get(k) ?? 0) > Date.now() - 300000) continue;
    if(prefetch&&queue.size>=600&&!queue.has(k))continue;
    if(!prefetch&&queue.size>=1500&&!queue.has(k))queue.delete(queue.keys().next().value!);
    queue.set(k, target);
  }
  if (!timer && queue.size)
    timer = setTimeout(() => {
      timer = undefined;
      void drain();
    }, 25);
}
async function drain() {
  if (running || !fetcher) return;
  running = true;
  try {
    for (const [locale, queue] of pending) {
      while (queue.size && fetcher) {
        const batch = [...queue.entries()].slice(0, 100);
        batch.forEach(([k]) => queue.delete(k));
        try {
          const rows = await fetcher(
            locale,
            batch.map(([, target]) => target),
          );
          batch.forEach(([k]) => {
            attempted.set(k, Date.now());
            retries.delete(k);
          });
          const received = new Set(rows.map((row) => key(locale, row.entity, row.entityId)));
          for (const [k] of batch) {
            if (!received.has(k) && records.delete(k)) notify(k);
          }
          install(locale, rows);
          persist();
        } catch {
          batch.forEach(([k, target]) => {
            const count = (retries.get(k) ?? 0) + 1;
            retries.set(k, count);
            if (count < 3) queue.set(k, target);
            else {
              attempted.set(k, Date.now());
              retries.delete(k);
            }
          });
          break;
        }
      }
    }
  } finally {
    running = false;
    if ([...pending.values()].some((q) => q.size) && !timer)
      timer = setTimeout(() => {
        timer = undefined;
        void drain();
      }, 30000);
    while (attempted.size > 6000) attempted.delete(attempted.keys().next().value!);
  }
}
