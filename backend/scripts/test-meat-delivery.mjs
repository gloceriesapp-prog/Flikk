// Disposable local PostgreSQL only. Never reads dotenv or a remote database URL.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const work = mkdtempSync(join(tmpdir(), 'meat-delivery-db-'));
const data = join(work, 'data');
let started = false;
const run = (command, args, input) => execFileSync(
  process.platform === 'darwin' && ['initdb', 'pg_ctl'].includes(command) ? `/opt/homebrew/opt/postgresql@17/bin/${command}` : command,
  args, { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
const sql = input => run('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', work, '-p', '65443', '-d', 'postgres'], input);
try {
  run('initdb', ['-D', data, '--no-locale', '--encoding=UTF8', '--auth-local=trust', '--auth-host=reject']);
  run('pg_ctl', ['-D', data, '-l', join(work, 'postgres.log'), '-o', `-k ${work} -h "" -p 65443`, '-w', 'start']);
  started = true;
  sql(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE delivery_settings(estimated_delivery_minutes integer); INSERT INTO delivery_settings VALUES(12);
    CREATE TABLE products(id integer PRIMARY KEY,name text,category text);
    INSERT INTO products VALUES(1,'Broiler Chicken','Non Veg'),(2,'Mackerel','Non Veg'),(3,'Chicken Masala','Spices'),(4,'Milk','Dairy');
    CREATE TABLE trips(id uuid PRIMARY KEY,created_at timestamptz DEFAULT now(),estimated_delivery_minutes integer,estimated_delivery_at timestamptz);
    CREATE TABLE orders(id uuid PRIMARY KEY,trip_id uuid,deliver_from timestamptz,placed_at timestamptz DEFAULT now(),estimated_delivery_minutes integer,estimated_delivery_at timestamptz);
    CREATE TABLE order_items(order_id uuid,product_id integer);`);
  sql(readFileSync(new URL('../migrations/20261129090000_category_delivery_windows.sql', import.meta.url), 'utf8'));
  sql(`CREATE TRIGGER order_estimate BEFORE INSERT OR UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION snapshot_delivery_estimate();
    CREATE TRIGGER trip_estimate BEFORE INSERT OR UPDATE ON trips FOR EACH ROW EXECUTE FUNCTION snapshot_delivery_estimate();`);
  sql(readFileSync(new URL('../migrations/20261204120000_meat_delivery_estimate.sql', import.meta.url), 'utf8'));
  sql(`INSERT INTO orders(id) VALUES('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002'),('00000000-0000-4000-8000-000000000003');
    INSERT INTO order_items VALUES('00000000-0000-4000-8000-000000000001',1),('00000000-0000-4000-8000-000000000002',2),('00000000-0000-4000-8000-000000000003',3);
    DO $$ BEGIN
      IF (SELECT estimated_delivery_minutes FROM orders WHERE id='00000000-0000-4000-8000-000000000001')<>45 THEN RAISE EXCEPTION 'Meat promise not raised'; END IF;
      IF EXISTS(SELECT 1 FROM orders WHERE id IN('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003') AND estimated_delivery_minutes<>12) THEN RAISE EXCEPTION 'Other categories changed'; END IF;
    END $$;
    UPDATE category_delivery_windows SET min_minutes=50,max_minutes=60 WHERE category='Meat';
    INSERT INTO trips(id) VALUES('00000000-0000-4000-8000-000000000001'); INSERT INTO orders(id,trip_id) VALUES('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000001');
    INSERT INTO order_items VALUES('00000000-0000-4000-8000-000000000004',1),('00000000-0000-4000-8000-000000000005',4);
    DO $$ BEGIN
      IF (SELECT estimated_delivery_minutes FROM trips WHERE id='00000000-0000-4000-8000-000000000001')<>60 OR EXISTS(SELECT 1 FROM orders WHERE trip_id='00000000-0000-4000-8000-000000000001' AND estimated_delivery_minutes<>60) THEN RAISE EXCEPTION 'Mixed trip estimate inconsistent'; END IF;
      IF (SELECT estimated_delivery_minutes FROM orders WHERE id='00000000-0000-4000-8000-000000000001')<>45 THEN RAISE EXCEPTION 'Historical promise changed'; END IF;
      BEGIN UPDATE category_delivery_windows SET min_minutes=30 WHERE category='Meat'; RAISE EXCEPTION 'Minimum was not enforced'; EXCEPTION WHEN check_violation THEN NULL; END;
    END $$;`);
  console.log('PASS: meat-only 45-minute promise, fish/spice isolation, Admin changes, mixed trip propagation and historical snapshots.');
  sql(`INSERT INTO orders(id,deliver_from) VALUES('00000000-0000-4000-8000-000000000006',now()+interval '1 day');
    INSERT INTO order_items VALUES('00000000-0000-4000-8000-000000000006',1);
    DO $$ BEGIN
      IF (SELECT estimated_delivery_minutes<>12 OR deliver_from<now()+interval '23 hours' FROM orders WHERE id='00000000-0000-4000-8000-000000000006') THEN RAISE EXCEPTION 'Scheduled delivery was changed'; END IF;
    END $$;`);
  console.log('PASS: scheduled delivery windows remain unchanged.');
} catch (error) {
  console.error(error.stderr?.toString() || error.message);
  process.exitCode = 1;
} finally {
  if (started) run('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']);
  rmSync(work, { recursive: true, force: true });
}
