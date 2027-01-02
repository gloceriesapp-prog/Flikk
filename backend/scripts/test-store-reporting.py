"""Test the actual reporting migration in a disposable local database only."""
from pathlib import Path
import subprocess

DATABASE = 'flikk_store_reporting_tests'
CONTAINER = 'supabase_db_flikk-local'
ROOT = Path(__file__).resolve().parents[1]


def docker(*args, sql=None):
    return subprocess.run(['docker', '--context', 'colima', *args], input=sql,
                          text=True, capture_output=True, check=True).stdout.strip()


def query(sql, database=DATABASE):
    return docker('exec', '-i', CONTAINER, 'psql', '-X', '-U', 'postgres',
                  '-d', database, '-v', 'ON_ERROR_STOP=1', '-At', sql=sql)


if not docker('context', 'inspect', 'colima', '--format', '{{.Endpoints.docker.Host}}').startswith('unix://'):
    raise RuntimeError('Local Colima Unix socket required')
if query(f"SELECT 1 FROM pg_database WHERE datname='{DATABASE}'", 'postgres'):
    raise RuntimeError('Test database already exists; refusing to modify it')
query(f'CREATE DATABASE {DATABASE}', 'postgres')
try:
    query('''
      CREATE TABLE public.orders(id uuid PRIMARY KEY,store_id uuid,status text,delivered_at timestamptz);
      CREATE TABLE public.order_line_money(order_id uuid,store_id uuid,gross_paise bigint);
      CREATE TABLE public.store_payouts(store_id uuid,amount_paise bigint,paid_at timestamptz);
      CREATE TABLE public.store_ledger_entries(store_id uuid,amount_paise bigint);
      ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.order_line_money ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.store_payouts ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.store_ledger_entries ENABLE ROW LEVEL SECURITY;
      GRANT SELECT ON ALL TABLES IN SCHEMA public TO service_role;
      -- The existing balance dependency is isolated; its business logic is unchanged.
      CREATE FUNCTION public.store_money_summary(p_store uuid)
        RETURNS TABLE(store_id uuid,balance_paise bigint)
        LANGUAGE sql STABLE SET search_path='' AS $$
        SELECT p_store,coalesce(sum(amount_paise),0)::bigint
        FROM public.store_ledger_entries WHERE store_id=p_store;
      $$;
      REVOKE ALL ON FUNCTION public.store_money_summary(uuid) FROM PUBLIC,anon,authenticated;
      GRANT EXECUTE ON FUNCTION public.store_money_summary(uuid) TO service_role;
    ''')
    query((ROOT / 'migrations/20261229140000_store_period_reporting.sql').read_text())
    query((ROOT / 'tests/sql/store-period-reporting.sql').read_text())
    print('Local reporting checks passed: IST day/week/month/year boundaries, '
          '5100-row totals, isolation, zeroes, balance invariance, grants and read-only execution.')
finally:
    query(f'DROP DATABASE {DATABASE}', 'postgres')
