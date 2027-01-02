import { expect, it } from 'vitest';
import { readAllRows } from './readAllRows.js';

const table = Array.from({ length: 2500 }, (_, i) => i);
const read = async (from: number, to: number) => ({ data: table.slice(from, to + 1).slice(0, 1000), error: null });

it('reads past the 1,000 row limit, in order', async () => {
  expect((await readAllRows<number>(read)).data).toEqual(table);
});

it('passes a failed page on instead of returning part of the list', async () => {
  const result = await readAllRows(async (from) => (from ? { data: null, error: 'lost' } : read(0, 999)));
  expect(result).toEqual({ data: [], error: 'lost' });
});
