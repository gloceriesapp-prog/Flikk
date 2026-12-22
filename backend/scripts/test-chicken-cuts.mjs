// Disposable local PostgreSQL only. Never reads dotenv or a remote database URL.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const work = mkdtempSync(join(tmpdir(), 'chicken-cuts-db-'));
const data = join(work, 'data');
let started = false;
const run = (command, args, input) => execFileSync(
  process.platform === 'darwin' && ['initdb', 'pg_ctl'].includes(command) ? `/opt/homebrew/opt/postgresql@17/bin/${command}` : command,
  args, { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
const sql = input => run('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', work, '-p', '65442', '-d', 'postgres'], input);
try {
  run('initdb', ['-D', data, '--no-locale', '--encoding=UTF8', '--auth-local=trust', '--auth-host=reject']);
  run('pg_ctl', ['-D', data, '-l', join(work, 'postgres.log'), '-o', `-k ${work} -h "" -p 65442`, '-w', 'start']);
  started = true;
  sql(`CREATE TABLE products (id integer PRIMARY KEY, name text, category text, cut_options_enabled boolean NOT NULL DEFAULT false);
    INSERT INTO products VALUES (1,'Fresh Chicken','Chicken',false),(2,'Chicken Masala','Spices',false),(3,'Fish','Fish',false);`);
  sql(readFileSync(new URL('../migrations/20261204100000_required_chicken_cuts.sql', import.meta.url), 'utf8'));
  sql(`INSERT INTO products VALUES (6,'Broiler Skinless Chicken','Non Veg',false),(7,'Fish','Non Veg',false),(8,'Chicken Puppy Food','Dog Food & Treats',false);`);
  sql(readFileSync(new URL('../migrations/20261204110000_nonveg_chicken_cuts.sql', import.meta.url), 'utf8'));
  sql(`INSERT INTO products VALUES (4,'Chicken','Fresh CHICKEN',false),(5,'Vegetables','Vegetables',false);
    UPDATE products SET cut_options_enabled=false WHERE id=1;
    UPDATE products SET category='Chicken' WHERE id=5;
    DO $$ BEGIN
      IF EXISTS(SELECT 1 FROM products WHERE id IN(1,4,5,6) AND NOT cut_options_enabled) THEN RAISE EXCEPTION 'Chicken cuts not required'; END IF;
      IF EXISTS(SELECT 1 FROM products WHERE id IN(2,3,7,8) AND cut_options_enabled) THEN RAISE EXCEPTION 'Non-chicken product changed'; END IF;
    END $$;`);
  console.log('PASS: existing chicken backfill, new products, category changes, required flag and non-chicken isolation.');
} catch (error) {
  console.error(error.stderr?.toString() || error.message);
  process.exitCode = 1;
} finally {
  if (started) run('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']);
  rmSync(work, { recursive: true, force: true });
}
