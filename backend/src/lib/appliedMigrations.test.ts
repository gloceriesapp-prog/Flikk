import { expect, it, vi } from 'vitest';
import { missingMigrations } from '../../scripts/check-applied-migrations.mjs';

const reply = (status: number, body: unknown) => vi.fn(async () => ({ ok: status < 300, status, json: async () => body }) as Response);
const config = { url: 'https://db.example.com', key: 'k', files: ['001_a.sql', '002_b.sql'] };

it('passes only when the database says nothing is missing', async () => {
  const fetch = reply(200, []);
  expect(await missingMigrations({ ...config, fetch })).toEqual([]);
  expect(fetch).toHaveBeenCalledWith('https://db.example.com/rest/v1/rpc/missing_migrations',
    expect.objectContaining({ method: 'POST', body: JSON.stringify({ p_files: config.files }) }));
  expect(await missingMigrations({ ...config, fetch: reply(200, ['002_b.sql']) })).toEqual(['002_b.sql']);
});

it('fails rather than passing when the answer cannot be had', async () => {
  await expect(missingMigrations({ ...config, fetch: reply(404, {}) })).rejects.toThrow(/20261227092000/);
  await expect(missingMigrations({ ...config, fetch: reply(200, { message: 'x' }) })).rejects.toThrow();
  await expect(missingMigrations({ ...config, files: [], fetch: reply(200, []) })).rejects.toThrow();
});
