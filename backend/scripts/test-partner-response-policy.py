"""Exercise actual response-policy functions in a disposable local database."""
from pathlib import Path
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor

ROOT = Path(__file__).resolve().parents[1]
DATABASE = 'flikk_response_policy_tests'
CONTAINER = 'supabase_db_flikk-local'


def docker(*args, sql=None):
    return subprocess.run(['docker', '--context', 'colima', *args], input=sql,
                          text=True, capture_output=True, check=True).stdout.strip()


def query(sql, database=DATABASE):
    return docker('exec', '-i', CONTAINER, 'psql', '-X', '-U', 'postgres', '-d', database,
                  '-v', 'ON_ERROR_STOP=1', '-At', sql=sql)


def function(file, start, end):
    source = (ROOT / 'migrations' / file).read_text()
    return source[source.index(start):source.index(end, source.index(start))]


expected = 'unix://' + str(Path.home() / '.colima/default/docker.sock')
if docker('context', 'inspect', 'colima', '--format', '{{.Endpoints.docker.Host}}') != expected:
    raise RuntimeError('Exact local Colima socket required')
if query(f"SELECT 1 FROM pg_database WHERE datname='{DATABASE}'", 'postgres'):
    raise RuntimeError('Test database already exists; refusing to overwrite')
query(f'CREATE DATABASE {DATABASE}', 'postgres')
try:
    query((ROOT / 'tests/sql/partner-response-policy-schema.sql').read_text())
    query(function('20261208140000_scheduled_orders_at_store.sql',
                   'CREATE OR REPLACE FUNCTION public.scheduled_acceptance_deadline',
                   'CREATE OR REPLACE FUNCTION public.stamp_store_visible_at'))
    query(function('20261208140000_scheduled_orders_at_store.sql',
                   'CREATE OR REPLACE FUNCTION public.enqueue_store_alert',
                   '-- The shop just opened'))
    query(function('20261014163158_partner_order_acceptance.sql',
                   'CREATE OR REPLACE FUNCTION public.partner_accept_order',
                   "NOTIFY pgrst"))
    query((ROOT / 'migrations/20261229150000_partner_order_response_policy.sql').read_text())
    query((ROOT / 'tests/sql/partner-response-policy.sql').read_text())
    race_id = '00000000-0000-4000-c003-000000000001'
    query(f"INSERT INTO orders(id,store_id,store_visible_at,acceptance_deadline_at) VALUES('{race_id}','00000000-0000-4000-c002-000000000001',now(),now()+interval '1 second')")
    with ThreadPoolExecutor(max_workers=1) as pool:
        acceptance = pool.submit(query, f"BEGIN; SELECT public.partner_accept_order('{race_id}','00000000-0000-4000-c002-000000000001','00000000-0000-4000-c001-000000000001'); SELECT pg_advisory_xact_lock(900001); SELECT pg_sleep(2); COMMIT;")
        for _ in range(40):
            if query("SELECT count(*) FROM pg_locks WHERE locktype='advisory' AND objid=900001 AND granted") == '1':
                break
            time.sleep(0.025)
        else:
            raise RuntimeError('Acceptance did not acquire its test coordination lock')
        query("SELECT pg_sleep(1.1); SELECT public.cancel_unanswered_store_orders()")
        acceptance.result()
    query("SELECT public.cancel_unanswered_store_orders()")
    if query(f"SELECT status='placed' AND accepted_at IS NOT NULL FROM orders WHERE id='{race_id}'") != 't':
        raise RuntimeError('Concurrent cancellation overrode acceptance')
    print('Local response-policy SQL checks passed: deadlines, legacy/scheduled/bulk, payment gates, recipient isolation, deduplication, acceptance and cancellation.')
finally:
    query(f'DROP DATABASE {DATABASE}', 'postgres')
