import { beforeAll, afterAll, beforeEach, expect, it, vi } from 'vitest';
import express from 'express';
import type { Server } from 'node:http';
let server: Server, base: string;
const mocked = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock('../db/supabase.js', () => ({ supabase: mocked }));
vi.mock('../middleware/auth.js', () => ({
  requireAuth: (req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (!req.headers['x-test-user']) return res.sendStatus(401);
    Object.assign(req, {
      user: { id: req.headers['x-test-user'], role: req.headers['x-test-role'] ?? 'customer' },
    });
    next();
  },
  requireRole:
    (role: string) => (req: express.Request, res: express.Response, next: express.NextFunction) => {
      if ((req as unknown as { user: { role: string } }).user.role !== role)
        return res.sendStatus(403);
      next();
    },
}));
import { localizationRouter } from './router.js';
const app = express();
app.use(express.json());
app.use('/localization', localizationRouter);
app.use(
  (
    error: { status?: number; statusCode?: number },
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => res.status(error.status ?? error.statusCode ?? 400).json({ error: 'request failed' }),
);
beforeAll(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No test port');
  base = `http://127.0.0.1:${address.port}`;
});
afterAll(
  () =>
    new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    ),
);
function request(_app: unknown) {
  return {
    get: (url: string) => chain('GET', url),
    post: (url: string) => chain('POST', url),
    patch: (url: string) => chain('PATCH', url),
  };
}
function chain(method: string, url: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  let body: unknown;
  const result = {
    set: (key: string, value: string) => {
      headers[key] = value;
      return result;
    },
    send: (value: unknown) => {
      body = value;
      return result;
    },
    expect: async (status: number) => {
      const response = await fetch(base + url, {
        method,
        headers,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      expect(response.status).toBe(status);
      return {
        body:
          response.status === 304
            ? null
            : await response.text().then((text) => {
                try {
                  return JSON.parse(text);
                } catch {
                  return text;
                }
              }),
        headers: Object.fromEntries(response.headers),
      };
    },
  };
  return result;
}
beforeEach(() => {
  vi.clearAllMocks();
  mocked.rpc.mockResolvedValue({ data: [], error: null });
});
it('validates public batches before touching the database', async () => {
  for (const entity of ['__proto__', 'constructor', 'ui'])
    await request(app)
      .post('/localization/content')
      .send({ locale: 'kn', targets: [{ entity, entityId: '1' }] })
      .expect(400);
  await request(app)
    .post('/localization/content')
    .send({ locale: 'kn', targets: Array(101).fill({ entity: 'product', entityId: '1' }) })
    .expect(400);
  expect(mocked.rpc).not.toHaveBeenCalled();
  await request(app)
    .post('/localization/content')
    .send({ locale: 'kn', targets: [{ entity: 'product', entityId: '1' }] })
    .expect(200);
  expect(mocked.rpc).toHaveBeenCalledWith('published_localization_content', {
    p_locale: 'kn',
    p_targets: [{ entity: 'product', entityId: '1' }],
  });
});
it('degrades gracefully on a pending migration and supports conditional UI responses', async () => {
  mocked.rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202' } });
  const content = await request(app)
    .post('/localization/content')
    .send({ locale: 'hi', targets: [{ entity: 'product', entityId: '1' }] })
    .expect(200);
  expect(content.body.items).toEqual([]);
  const response = await request(app).get('/localization/ui?locale=kn').expect(200);
  expect(response.body.messages).toEqual({});
  await request(app)
    .get('/localization/ui?locale=kn')
    .set('If-None-Match', response.headers.etag)
    .expect(304);
});
it('keeps preference writes owned and limits them to locale only', async () => {
  await request(app).patch('/localization/preference').send({ locale: 'kn' }).expect(401);
  await request(app)
    .patch('/localization/preference')
    .set('x-test-user', 'a')
    .set('x-test-role', 'partner')
    .send({ locale: 'kn' })
    .expect(403);
  await request(app)
    .patch('/localization/preference')
    .set('x-test-user', 'a')
    .send({ locale: 'kn', customer_id: 'b' })
    .expect(400);
  const upsert = vi.fn().mockResolvedValue({ error: null });
  mocked.from.mockReturnValue({ upsert });
  await request(app)
    .patch('/localization/preference')
    .set('x-test-user', 'a')
    .send({ locale: 'kn' })
    .expect(200);
  expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ customer_id: 'a', locale: 'kn' }), {
    onConflict: 'customer_id',
  });
});
