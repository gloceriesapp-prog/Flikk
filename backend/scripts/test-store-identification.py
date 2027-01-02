"""Exercise the actual migration in a disposable local Docker Postgres database.

No environment files, remote URLs, credentials, or application database writes.
Run: python3 backend/scripts/test-store-identification.py
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from math import gcd
import subprocess

DATABASE = 'flikk_store_identification_tests'
CONTAINER = 'supabase_db_flikk-local'
ROOT = Path(__file__).resolve().parents[1]


def docker(*args, sql=None):
    result = subprocess.run(['docker', '--context', 'colima', *args],
                            input=sql, text=True, capture_output=True, check=True)
    return result.stdout.strip()


def query(sql, database=DATABASE):
    return docker('exec', '-i', CONTAINER, 'psql', '-X', '-U', 'postgres',
                  '-d', database, '-v', 'ON_ERROR_STOP=1', '-At', sql=sql)


socket = docker('context', 'inspect', 'colima', '--format', '{{.Endpoints.docker.Host}}')
if not socket.startswith('unix://'):
    raise RuntimeError('Only the local Colima Unix socket is allowed')
if query(f"SELECT 1 FROM pg_database WHERE datname='{DATABASE}'", 'postgres'):
    raise RuntimeError('Test database already exists; refusing to alter it')

query(f'CREATE DATABASE {DATABASE}', 'postgres')
try:
    query('''
      CREATE TABLE public.stores (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL);
      ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
      GRANT SELECT, INSERT, UPDATE, DELETE ON public.stores TO service_role;
      INSERT INTO public.stores(name) VALUES ('Legacy test A'), ('Legacy test B');
    ''')
    query((ROOT / 'migrations/20261229120000_store_identification_codes.sql').read_text())
    assert query("SELECT store_code FROM public.stores ORDER BY store_code") == 'AA-0001\nAA-0002'
    mixed_migration = (ROOT / 'migrations/20261229130000_mix_store_identification_codes.sql').read_text()
    query("SELECT setval('public.store_identification_code_seq',6084001,true)")
    try:
        query(mixed_migration)
        raise AssertionError('Out-of-capacity conversion should fail')
    except subprocess.CalledProcessError as error:
        assert 'Existing allocation exceeds' in error.stderr
    assert query("SELECT store_code FROM public.stores ORDER BY store_code") == 'AA-0001\nAA-0002'
    assert query("SELECT seqmax FROM pg_sequence WHERE seqrelid='public.store_identification_code_seq'::regclass") == '6759999'
    assert query("SELECT tgenabled FROM pg_trigger WHERE tgrelid='public.stores'::regclass AND tgname='stores_identification_code'") == 'O'
    assert query("SELECT count(*) FROM pg_constraint WHERE conrelid='public.stores'::regclass AND conname='stores_store_code_unique'") == '1'
    # This is only the disposable fixture DB; undo the deliberate boundary probe.
    query("SELECT setval('public.store_identification_code_seq',2,true)")
    query(mixed_migration)
    assert query("SELECT store_code FROM public.stores ORDER BY store_code") == 'AD-4827\nAP-1556'
    assert gcd(104729, 6084000) == 1, 'Mixed allocation must be a bijection'

    def insert_batch(batch):
        return query(f"SET ROLE service_role; INSERT INTO public.stores(name) "
                     f"SELECT 'Concurrent test {batch}-' || n FROM generate_series(1,16) n;")

    with ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(insert_batch, range(8)))
    query((ROOT / 'tests/sql/store-identification.sql').read_text())
    print('Store identification checks passed: backfill, 128 concurrent inserts, '
          'conversion rollback, mixed codes, no leading zeros, immutability, '
          'permissions, non-reuse and exhaustion.')
finally:
    query(f'DROP DATABASE {DATABASE}', 'postgres')
