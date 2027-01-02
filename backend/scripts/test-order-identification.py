"""Actual order-reference/packing migration in disposable local Docker Postgres."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from math import gcd
import subprocess

ROOT = Path(__file__).resolve().parents[1]
DATABASE = 'flikk_order_identification_tests'
CONTAINER = 'supabase_db_flikk-local'


def docker(*args, sql=None):
    result = subprocess.run(['docker', '--context', 'colima', *args], input=sql, capture_output=True, text=True)
    if result.returncode:
        raise subprocess.CalledProcessError(result.returncode, result.args, output=result.stdout, stderr=result.stderr)
    return result.stdout.strip()


def query(sql, database=DATABASE):
    return docker('exec', '-i', CONTAINER, 'psql', '-X', '-U', 'postgres', '-d', database,
                  '-v', 'ON_ERROR_STOP=1', '-At', sql=sql)


expected = 'unix://' + str(Path.home() / '.colima/default/docker.sock')
if docker('context', 'inspect', 'colima', '--format', '{{.Endpoints.docker.Host}}') != expected:
    raise RuntimeError('Exact local Colima socket required')
if query(f"SELECT 1 FROM pg_database WHERE datname='{DATABASE}'", 'postgres'):
    raise RuntimeError('Disposable database already exists; refusing to overwrite')
assert gcd(104729000003, 547560000000) == 1
query(f'CREATE DATABASE {DATABASE}', 'postgres')
try:
    query("""
      CREATE SEQUENCE public.order_number_seq START 88777;
      CREATE TABLE public.orders(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),order_number text UNIQUE NOT NULL,
        status text DEFAULT 'placed',accepted_at timestamptz);
      CREATE TABLE public.products(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),is_veg boolean);
      CREATE TABLE public.order_items(order_id uuid REFERENCES public.orders(id),product_id uuid REFERENCES public.products(id));
      ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
      GRANT SELECT,INSERT,UPDATE ON ALL TABLES IN SCHEMA public TO service_role;
      INSERT INTO public.orders(id,order_number,accepted_at) VALUES
        ('00000000-0000-4000-d001-000000000001','GLO-1234-5678',now());
      -- Model the pre-existing older-client acceptance trigger's ordering.
      CREATE FUNCTION public.test_accept_on_pack() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
        IF OLD.status='placed' AND NEW.status='packed' AND OLD.accepted_at IS NULL THEN NEW.accepted_at:=now(); END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER orders_store_visible_at BEFORE UPDATE OF status ON public.orders FOR EACH ROW EXECUTE FUNCTION public.test_accept_on_pack();
    """)
    original = query("SELECT row_to_json(o)::text FROM public.orders o WHERE order_number='GLO-1234-5678'")
    query((ROOT / 'migrations/20261229160000_order_identification_and_packing_reminders.sql').read_text())
    if query("SELECT (to_jsonb(o)-'packing_reminder_minutes')::text FROM public.orders o WHERE order_number='GLO-1234-5678'") == '':
        raise RuntimeError('Legacy order disappeared')
    import json
    assert json.loads(original) == json.loads(query("SELECT (to_jsonb(o)-'packing_reminder_minutes')::text FROM public.orders o WHERE order_number='GLO-1234-5678'"))
    assert query('SELECT last_value FROM public.order_number_seq') == '88777'
    try:
        query((ROOT / 'tests/sql/order-identification-and-packing.sql').read_text())
    except subprocess.CalledProcessError as error:
        print(error.stderr)
        raise

    def insert_batch(batch):
        query("SET ROLE service_role; INSERT INTO public.orders(status) SELECT 'placed' FROM generate_series(1,32)")
    with ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(insert_batch, range(8)))
    assert query("SELECT count(*)=count(DISTINCT order_number) FROM public.orders") == 't'
    before = query("BEGIN; INSERT INTO public.orders(status) VALUES('placed') RETURNING order_number; ROLLBACK;").splitlines()[1]
    after = query("INSERT INTO public.orders(status) VALUES('placed') RETURNING order_number;").splitlines()[0]
    assert before != after, 'Rolled-back allocations must not be reused'
    query("SELECT setval('public.order_identification_seq',547559999999,true)")
    query("INSERT INTO public.orders(status) VALUES('placed')")
    try:
        query("INSERT INTO public.orders(status) VALUES('placed')")
        raise AssertionError('Sequence exhaustion should fail closed')
    except subprocess.CalledProcessError as error:
        assert 'maximum value' in error.stderr
    print('Local ID/packing SQL checks passed: 100000 unique mixed IDs, 256 concurrent inserts, legacy preservation, permissions, rollback non-reuse, exhaustion, 5/35-minute snapshots and older-client pack trigger.')
finally:
    query(f'DROP DATABASE {DATABASE}', 'postgres')
