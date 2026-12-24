// Local test database for the admin dashboard, without Docker or any hosted
// project: Homebrew PostgreSQL 17 + PostgREST behind Supabase's /rest/v1 path.
//   node backend/scripts/local-admin-db.mjs        start (Ctrl+C stops both)
// First run applies every migration and adds a sample shop with Anjal. The data
// stays in ~/.gloceries-local-db; delete that folder to start again.
// Rewrites the Supabase keys in apps/admin/.env.local and removes the photo
// storage, cut-out and website keys, so local testing cannot touch anything live.
// ponytail: tables and RPCs only. Auth admin calls, Storage and realtime answer
// 404; use `supabase start` when those are needed.
import { spawn, spawnSync } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const dir = join(homedir(), '.gloceries-local-db');
const data = join(dir, 'data');
const secretFile = join(dir, 'jwt-secret');
const [API, REST, PG] = [55421, 55423, 55422];
const bin = '/opt/homebrew/opt/postgresql@17/bin/';
const env = { ...process.env, PGHOST: '127.0.0.1', PGPORT: String(PG), PGUSER: 'postgres', PGDATABASE: 'flikk_migrations_tests', PSQL_BIN: `${bin}psql` };
function run(cmd, args, input) {
  const result = spawnSync(cmd, args, { env, cwd: root, input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 1 << 28 });
  if (result.status !== 0) throw new Error(`${cmd} failed: ${result.stderr?.slice(-800) || result.error}`);
}
const sql = (text) => run(`${bin}psql`, ['-X', '-q', '-v', 'ON_ERROR_STOP=1'], text);

mkdirSync(dir, { recursive: true, mode: 0o700 });
if (!existsSync(secretFile)) writeFileSync(secretFile, randomBytes(32).toString('hex'), { mode: 0o600 });
const secret = readFileSync(secretFile, 'utf8');
const jwt = (role) => {
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ role, iss: 'local' })}`;
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;
};

const envFile = join(root, 'apps/admin/.env.local');
const local = { NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${API}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: jwt('anon'), SUPABASE_SERVICE_ROLE_KEY: jwt('service_role') };
const kept = readFileSync(envFile, 'utf8').split('\n').filter((line) => !/^(NEXT_PUBLIC_SUPABASE_|SUPABASE_|R2_|LANDING_|PHOTOROOM_|IMAGE_WORKER_|REMBG_)/.test(line) && line.trim());
writeFileSync(envFile, `${[...kept, ...Object.entries(local).map(([key, value]) => `${key}=${value}`)].join('\n')}\n`, { mode: 0o600 });
const adminId = kept.find((line) => line.startsWith('ADMIN_USER_ID='))?.split('=')[1]?.replace(/["'\s]/g, '');
if (!/^[0-9a-f-]{36}$/i.test(adminId ?? '')) throw new Error('ADMIN_USER_ID is missing from apps/admin/.env.local');

if (!existsSync(join(data, 'PG_VERSION'))) run(`${bin}initdb`, ['-D', data, '-U', 'postgres', '--no-locale', '--encoding=UTF8', '--auth=trust']);
run(`${bin}pg_ctl`, ['-D', data, '-l', join(dir, 'postgres.log'), '-o', `-h 127.0.0.1 -p ${PG} -k ""`, '-w', 'start']);
const stop = () => { rest?.kill(); try { run(`${bin}pg_ctl`, ['-D', data, '-m', 'fast', '-w', 'stop']); } finally { process.exit(); } };
let rest;
process.on('SIGINT', stop); process.on('SIGTERM', stop);
try {
  if (!existsSync(join(dir, 'ready'))) {
    console.log('First run: applying every migration (about a minute)...');
    spawnSync(`${bin}dropdb`, ['--if-exists', 'flikk_migrations_tests'], { env: { ...env, PGDATABASE: 'postgres' } });
    run(`${bin}createdb`, ['flikk_migrations_tests']);
    run(process.execPath, ['backend/scripts/verify-fresh-migrations.mjs']);
    sql(readFileSync(new URL('./local-admin-seed.sql', import.meta.url), 'utf8').replaceAll(':ADMIN_ID', adminId));
    writeFileSync(join(dir, 'ready'), '');
  }
} catch (error) { console.error(error.message); stop(); }

rest = spawn('postgrest', { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, PGRST_DB_URI: `postgres://postgres@127.0.0.1:${PG}/flikk_migrations_tests`,
  PGRST_DB_SCHEMAS: 'public', PGRST_DB_ANON_ROLE: 'anon', PGRST_JWT_SECRET: secret, PGRST_SERVER_HOST: '127.0.0.1', PGRST_SERVER_PORT: String(REST), PGRST_LOG_LEVEL: 'error' } });
http.createServer((req, res) => {
  if (!req.url.startsWith('/rest/v1')) { res.writeHead(404, { 'content-type': 'application/json' }).end('{"message":"Not available in the local test database"}'); return; }
  const upstream = http.request({ host: '127.0.0.1', port: REST, method: req.method, path: req.url.slice('/rest/v1'.length) || '/', headers: req.headers }, (reply) => {
    res.writeHead(reply.statusCode, reply.headers); reply.pipe(res);
  });
  upstream.on('error', () => { res.writeHead(503, { 'content-type': 'application/json' }).end('{"message":"Local database is starting"}'); });
  req.pipe(upstream);
}).listen(API, '127.0.0.1', () => console.log(`Local admin database ready on http://127.0.0.1:${API}`));
