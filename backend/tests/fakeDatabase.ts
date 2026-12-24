// A stand-in for the Supabase client in contract tests. Rows come from
// packages/shared/types/db.ts, so every real column is present with its real
// nullability, and select() returns only the columns the route asked for. A
// column that does not exist throws, as it would in production.
// Test helper: imported by *.test.ts only.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type Data = Record<string, unknown>;
const tables = new Map<string, Map<string, string>>();
const source = readFileSync(join(__dirname, '../../packages/shared/types/db.ts'), 'utf8');
for (const [, table, body] of source.matchAll(/^ {2}(\w+): \{\n([\s\S]*?)^ {2}\};/gm)) {
  tables.set(table!, new Map([...body!.matchAll(/^ {4}(\w+): (.*);$/gm)].map(([, column, type]) => [column!, type!])));
}
function columnsOf(table: string) {
  const columns = tables.get(table);
  if (!columns) throw new Error(`No table ${table} in db.ts`);
  return columns;
}

/** A full row: null where the column allows it, otherwise 0 / '' / false. */
export function dbRow(table: string, values: Data = {}): Data {
  const columns = columnsOf(table);
  for (const key of Object.keys(values)) if (!columns.has(key) && !tables.has(key)) throw new Error(`No column ${table}.${key}`);
  const row: Data = {};
  for (const [column, type] of columns) {
    row[column] = type.endsWith('| null') ? null : type === 'number' ? 0 : type === 'boolean' ? false : type.endsWith('[]') ? [] : type === 'Json' ? {} : '';
  }
  return { ...row, ...values };
}

// "a, b, joined!fk(c, d)" -> its top-level parts.
function split(select: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let part = '';
  for (const char of select) {
    if (char === '(') depth++;
    if (char === ')') depth--;
    if (char === ',' && depth === 0) { parts.push(part.trim()); part = ''; } else part += char;
  }
  return [...parts, part.trim()].filter(Boolean);
}
function project(table: string, row: Data, select: string): Data {
  const out: Data = {};
  for (const part of split(select)) {
    const join = /^(\w+)(?:![\w]+)*\(([\s\S]*)\)$/.exec(part);
    if (part === '*') for (const column of columnsOf(table).keys()) out[column] = row[column];
    else if (join) {
      const [, joined, inner] = join as unknown as [string, string, string];
      const value = row[joined];
      out[joined] = Array.isArray(value) ? value.map((r: Data) => project(joined, r, inner)) : value ? project(joined, value as Data, inner) : null;
    } else if (columnsOf(table).has(part)) out[part] = row[part];
    else throw new Error(`No column ${table}.${part}`);
  }
  return out;
}

export const db: { rows: Record<string, Data[]>; rpc: Record<string, unknown>; writes: { table: string; values: unknown }[] } = { rows: {}, rpc: {}, writes: [] };

// Filters are ignored: a test puts in exactly the rows its route should find.
export const fakeSupabase = {
  rpc: async (name: string, args: Data) => {
    if (!(name in db.rpc)) throw new Error(`Test has no answer for rpc ${name}`);
    const answer = db.rpc[name];
    return { data: typeof answer === 'function' ? answer(args) : answer, error: null };
  },
  from: (table: string) => {
    let select = '*';
    let head = false;
    const rows = () => (db.rows[table] ?? []).map((row) => project(table, row, select));
    const one = async () => ({ data: rows()[0] ?? null, error: null });
    const query: Data = {
      select: (columns = '*', options?: { head?: boolean }) => { select = columns; head = options?.head === true; return query; },
      insert: (values: unknown) => { db.writes.push({ table, values }); return query; },
      single: one, maybeSingle: one,
      then: (done: (result: unknown) => unknown) => { const data = rows(); return Promise.resolve({ data: head ? null : data, count: data.length, error: null }).then(done); },
    };
    for (const filter of ['eq', 'neq', 'in', 'is', 'or', 'not', 'gte', 'lte', 'gt', 'lt', 'order', 'limit', 'range']) query[filter] = () => query;
    return query;
  },
};
