#!/usr/bin/env python3
"""Full-schema, disposable-local packing/refund tests; no provider connections.
Usage: python3 backend/scripts/test-partner-fulfilment.py --rebuild
Never modifies the application database. --rebuild requires our own guard.
"""
from pathlib import Path
import argparse
import json
import subprocess
from concurrent.futures import ThreadPoolExecutor

ROOT = Path(__file__).resolve().parents[1]
DB = 'flikk_migrations_tests'
CONTAINER = 'supabase_db_flikk-local'
DOCKER = ['docker', '--context', 'colima']
GUARD = 'codex-local-fulfilment'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--rebuild', action='store_true')
args = parser.parse_args()
endpoint = subprocess.run(DOCKER + ['context', 'inspect', 'colima', '--format', '{{.Endpoints.docker.Host}}'], capture_output=True, text=True, check=True).stdout.strip()
if endpoint != 'unix://' + str(Path.home() / '.colima/default/docker.sock'):
    raise SystemExit('Refuse any non-local Docker endpoint')

def query(sql, database=DB, allow_error=False):
    result = subprocess.run(DOCKER + ['exec', '-i', CONTAINER, 'psql', '-X', '-U', 'postgres', '-d', database, '-v', 'ON_ERROR_STOP=1', '-Atq'], input=sql, capture_output=True, text=True)
    if result.returncode and not allow_error:
        raise RuntimeError(result.stderr)
    return result if allow_error else result.stdout.strip()

def cancellation_race(query, fixture):
    import re
    import time
    definition = re.search(r'CREATE FUNCTION pg_temp\.fixture_order\(.*?END \$\$;', fixture, re.S).group(0)
    oid = query(definition + '\nSELECT pg_temp.fixture_order(true);').splitlines()[-1]
    shop = '00000000-0000-4000-ca00-000000000005'
    owner = '00000000-0000-4000-ca00-000000000002'
    line = query(f"SELECT id FROM public.order_items WHERE order_id='{oid}' AND unit_price_at_order=80")
    query(f"SELECT public.partner_packing_command('{oid}','{shop}','{owner}','{line}','unavailable',NULL,0,gen_random_uuid());")
    attempt, lease, payment = query(f"UPDATE public.fulfilment_refund_attempts SET lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes' WHERE order_id='{oid}' RETURNING id||'|'||lease_token||'|'||payment_id;").split('|')
    def cancel():
        return query(f"BEGIN; SET LOCAL application_name='fulfilment-cancel-race'; SELECT pg_advisory_xact_lock(hashtextextended('{oid}',790)); UPDATE public.orders SET status='cancelled',cancel_reason='LOCAL TEST concurrent cancellation' WHERE id='{oid}'; SELECT pg_sleep(2); COMMIT;", allow_error=True)
    with ThreadPoolExecutor(max_workers=2) as pool:
        cancelling = pool.submit(cancel)
        observed = False
        for _ in range(30):
            if query("SELECT EXISTS(SELECT 1 FROM pg_locks l JOIN pg_stat_activity a ON a.pid=l.pid WHERE a.application_name='fulfilment-cancel-race' AND l.locktype='advisory' AND l.granted)") == 't':
                observed = True
                break
            time.sleep(0.03)
        assert observed, 'Cancellation lock was not observed'
        result = query(f"SELECT public.save_fulfilment_refund('{attempt}','{lease}',jsonb_build_object('request_paise',8000));")
        assert cancelling.result().returncode == 0, 'Cancellation transaction failed'
    assert result == 'f', 'Unsent shortage froze after cancellation committed'
    assert query(f"SELECT status||'|'||coalesce(request_paise::text,'NULL') FROM public.fulfilment_refund_attempts WHERE id='{attempt}'") == 'superseded|NULL'
    assert query(f"SELECT count(*) FROM public.refund_payment_reservations WHERE payment_id='{payment}'") == '0'
    # Saving the non-create branch must not claim another refund is still owed.
    assert query(f"SELECT public.save_fulfilment_refund('{attempt}','{lease}',jsonb_build_object('status','manual_required','release',true));") == 'f'
    assert query(f"SELECT count(*) FROM public.customer_notifications WHERE order_id='{oid}' AND body LIKE '%still owe%'") == '0'
    print('Cancellation-versus-first-refund-freeze assertion passed', flush=True)

exists = query("SELECT 1 FROM pg_database WHERE datname='flikk_migrations_tests'", 'postgres')
if exists:
    if not args.rebuild or query('SELECT name FROM public._fulfilment_test_guard') != GUARD:
        raise SystemExit('Existing test database: use --rebuild only for the matching disposable guard')
    query('DROP DATABASE flikk_migrations_tests', 'postgres')
query('CREATE DATABASE flikk_migrations_tests', 'postgres')
query((ROOT / 'tests/sql/migration-bootstrap.sql').read_text())
query("CREATE TABLE public._fulfilment_test_guard(name text); INSERT INTO public._fulfilment_test_guard VALUES('codex-local-fulfilment'); ALTER TABLE public._fulfilment_test_guard ENABLE ROW LEVEL SECURITY; REVOKE ALL ON public._fulfilment_test_guard FROM PUBLIC,anon,authenticated;")
for index, migration in enumerate(json.loads((ROOT / 'migrations/manifest.json').read_text())['migrations']):
    file = ROOT / 'migrations' / migration['file']
    # The manifest is verified by migrations.mjs; loading the exact file here
    # exercises dependencies and all real triggers, without fixture substitutes.
    query(file.read_text())
    if index % 50 == 0:
        print(f'Loaded migration {index + 1}', flush=True)
print('All migrations loaded', flush=True)
fixture = (ROOT / 'tests/sql/partner-fulfilment.sql').read_text()
# The committed rows live only in the guarded disposable database, so two
# independent psql transactions can exercise the real row/advisory locks.
race_setup = """
CREATE TABLE public._fulfilment_race_target(id uuid);
ALTER TABLE public._fulfilment_race_target ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public._fulfilment_race_target FROM PUBLIC,anon,authenticated;
INSERT INTO public._fulfilment_race_target SELECT pg_temp.fixture_order(true);
"""
fixture = fixture.replace('-- The guard also protects', race_setup + '\n-- The guard also protects').replace('ROLLBACK;', 'COMMIT;')
query(fixture)
print('Transactional money, stock, authorization and reconciliation assertions passed', flush=True)
cancellation_race(query, fixture)
oid = query('SELECT id FROM public._fulfilment_race_target')
lines = query(f"SELECT id FROM public.order_items WHERE order_id='{oid}' ORDER BY id").splitlines()
shop = '00000000-0000-4000-ca00-000000000005'
owner = '00000000-0000-4000-ca00-000000000002'

def pick(line):
    return query(f"SELECT public.partner_packing_command('{oid}','{shop}','{owner}','{line}','pick',true,0,gen_random_uuid());", allow_error=True)
with ThreadPoolExecutor(max_workers=2) as pool:
    outcomes = list(pool.map(pick, lines[:2]))
assert sum(result.returncode == 0 for result in outcomes) == 1, 'Concurrent stale checkbox writers both committed'
assert any('PACKING_CHANGED' in result.stderr for result in outcomes), 'Missing conflict response'
assert query(f"SELECT packing_revision FROM public.orders WHERE id='{oid}'") == '1'
assert query(f"SELECT count(*) FROM public.order_items WHERE order_id='{oid}' AND packing_state='picked'") == '1'
# Concurrent reservations for the same capture cannot independently spend it.
def reserve(_):
    return query("SELECT public.reserve_refund_payment('pay_MOCKRace',gen_random_uuid(),15000,22000);", allow_error=True)
with ThreadPoolExecutor(max_workers=2) as pool:
    outcomes = list(pool.map(reserve, range(2)))
assert sum(result.returncode == 0 for result in outcomes) == 1, 'Concurrent refund cap exceeded'
assert query("SELECT sum(amount_paise) FROM public.refund_payment_reservations WHERE payment_id='pay_MOCKRace'") == '15000'
# Final Ready is fenced against a simultaneous edit of the checklist.
query(f"UPDATE public.order_items SET packing_state='picked' WHERE order_id='{oid}';")
line = lines[0]
def race(action):
    sql = f"SELECT public.partner_ready_order('{oid}','{shop}','{owner}');" if action == 'ready' else f"SELECT public.partner_packing_command('{oid}','{shop}','{owner}','{line}','pick',false,1,gen_random_uuid());"
    return query(sql, allow_error=True)
with ThreadPoolExecutor(max_workers=2) as pool:
    list(pool.map(race, ['ready', 'unpick']))
assert query(f"SELECT count(*) FROM public.orders o WHERE o.id='{oid}' AND o.status='packed' AND EXISTS(SELECT 1 FROM public.order_items i WHERE i.order_id=o.id AND packing_state='pending')") == '0', 'Packed with an unresolved line'
print('Concurrent checklist, Ready and shared-payment-cap assertions passed', flush=True)
print('Local-only fulfilment checks passed. Disposable fixture retained for inspection.', flush=True)
