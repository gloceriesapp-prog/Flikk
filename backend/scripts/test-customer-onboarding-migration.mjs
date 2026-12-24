// Real PostgreSQL test in a disposable Unix-socket-only cluster. No production
// connection, dotenv loading, account credentials or customer data are used.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const work = mkdtempSync(join(tmpdir(), 'customer-onboarding-db-'));
const data = join(work, 'data');
let started = false;
const run = (command, args, input) => execFileSync(command, args, { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
const sql = input => run('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', work, '-p', '65437', '-d', 'postgres'], input);
try {
  run('initdb', ['-D', data, '--no-locale', '--encoding=UTF8', '--auth-local=trust', '--auth-host=reject']);
  started = true;
  run('pg_ctl', ['-D', data, '-l', join(work, 'postgres.log'), '-o', `-k ${work} -h "" -p 65437`, '-w', 'start']);
  sql(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE TABLE public.users(id uuid PRIMARY KEY, role text NOT NULL, account_type text, name text);
    INSERT INTO public.users VALUES ('00000000-0000-0000-0000-000000000001','customer','customer','Existing customer');`);
  sql(readFileSync(new URL('../migrations/20261201090000_customer_profile_onboarding.sql', import.meta.url), 'utf8'));
  sql(`
    INSERT INTO public.users VALUES
      ('00000000-0000-0000-0000-000000000002','customer','customer',NULL),
      ('00000000-0000-0000-0000-000000000003','customer','store_owner',NULL),
      ('00000000-0000-0000-0000-000000000004','rider','rider',NULL),
      ('00000000-0000-0000-0000-000000000005','customer',NULL,NULL);
    DO $$ BEGIN
      IF EXISTS (SELECT 1 FROM public.customer_onboarding WHERE user_id='00000000-0000-0000-0000-000000000001') THEN
        RAISE EXCEPTION 'Existing customer was enrolled'; END IF;
      IF (SELECT count(*) FROM public.customer_onboarding) <> 2 THEN
        RAISE EXCEPTION 'Trigger did not isolate new customer accounts'; END IF;
      IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='public.customer_onboarding'::regclass) THEN
        RAISE EXCEPTION 'RLS not enabled'; END IF;
      IF has_table_privilege('authenticated','public.customer_onboarding','SELECT') OR
         has_table_privilege('authenticated','public.customer_onboarding','UPDATE') OR
         has_table_privilege('anon','public.customer_onboarding','SELECT') THEN
        RAISE EXCEPTION 'Direct API-client access is exposed'; END IF;
      IF NOT has_table_privilege('service_role','public.customer_onboarding','UPDATE') THEN
        RAISE EXCEPTION 'Backend cannot persist setup'; END IF;
      IF has_function_privilege('authenticated','public.start_customer_profile_onboarding()','EXECUTE') THEN
        RAISE EXCEPTION 'Trigger function exposed'; END IF;
      BEGIN
        UPDATE public.customer_onboarding SET completed_at=now()
          WHERE user_id='00000000-0000-0000-0000-000000000002';
        RAISE EXCEPTION 'Completion allowed without age';
      EXCEPTION WHEN check_violation THEN NULL; END;
      BEGIN
        UPDATE public.customer_onboarding SET age=121
          WHERE user_id='00000000-0000-0000-0000-000000000002';
        RAISE EXCEPTION 'Invalid age allowed';
      EXCEPTION WHEN check_violation THEN NULL; END;
    END $$;
    UPDATE public.users SET name='Asha' WHERE id='00000000-0000-0000-0000-000000000002';
    UPDATE public.customer_onboarding SET age=25,completed_at=now()
      WHERE user_id='00000000-0000-0000-0000-000000000002';
    DELETE FROM public.users WHERE id='00000000-0000-0000-0000-000000000005';
    DO $$ BEGIN
      IF (SELECT count(*) FROM public.customer_onboarding) <> 1 THEN
        RAISE EXCEPTION 'Account deletion did not remove onboarding data'; END IF;
      IF NOT EXISTS(SELECT 1 FROM public.customer_onboarding WHERE age=25 AND completed_at IS NOT NULL) THEN
        RAISE EXCEPTION 'Completion did not persist'; END IF;
    END $$;
  `);
  sql('ALTER TABLE public.users ADD COLUMN email text;');
  sql(readFileSync(new URL('../migrations/20261221120000_customer_name_email_onboarding.sql', import.meta.url), 'utf8'));
  sql(`
    INSERT INTO public.users(id,role,account_type,name) VALUES
      ('00000000-0000-0000-0000-000000000006','customer','customer',NULL);
    SELECT public.complete_customer_profile_onboarding('00000000-0000-0000-0000-000000000006','  New Customer  ',' person@example.com ',true);
    SELECT public.complete_customer_profile_onboarding('00000000-0000-0000-0000-000000000006','Must not overwrite','different@example.com',true);
    DO $$ BEGIN
      IF NOT EXISTS(SELECT 1 FROM public.customer_onboarding WHERE user_id='00000000-0000-0000-0000-000000000006' AND completed_at IS NOT NULL AND age IS NULL) THEN
        RAISE EXCEPTION 'Name/email setup did not complete without age'; END IF;
      IF NOT EXISTS(SELECT 1 FROM public.users WHERE id='00000000-0000-0000-0000-000000000006' AND name='New Customer' AND email='person@example.com') THEN
        RAISE EXCEPTION 'Profile fields or idempotency failed'; END IF;
      IF has_function_privilege('anon','public.complete_customer_profile_onboarding(uuid,text,text,boolean)','EXECUTE') OR
         has_function_privilege('authenticated','public.complete_customer_profile_onboarding(uuid,text,text,boolean)','EXECUTE') THEN
        RAISE EXCEPTION 'Completion exposed to client roles'; END IF;
      IF NOT has_function_privilege('service_role','public.complete_customer_profile_onboarding(uuid,text,text,boolean)','EXECUTE') THEN
        RAISE EXCEPTION 'Backend cannot complete setup'; END IF;
    END $$;
  `);
  console.log('Customer onboarding migration passed on isolated PostgreSQL.');
} catch (error) {
  console.error(error.stderr?.toString() || error.message);
  process.exitCode = 1;
} finally {
  if (started) {
    try { run('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']); }
    catch { console.error(`Could not stop the disposable database at ${work}; left its files intact.`); started = false; process.exitCode = 1; }
    if (started) rmSync(work, { recursive: true, force: true });
  } else rmSync(work, { recursive: true, force: true });
}
