"""Opt-in synthetic sales/payout fixtures. Local Docker/Supabase only; no dotenv.

--check validates in a rolled-back transaction; --apply adds the test dataset.
Never updates/deletes ledger rows, disables triggers, or contacts payment services.
"""
from pathlib import Path
import argparse
import os
import re
import subprocess
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
group = parser.add_mutually_exclusive_group(required=True)
group.add_argument('--check', action='store_true')
group.add_argument('--apply', action='store_true')
parser.add_argument('--new-orders', action='store_true', help='Add two new COD orders instead of reporting fixtures')
parser.add_argument('--incoming-alerts', action='store_true', help='Add three fresh response-policy test orders')
parser.add_argument('--incoming-batch', type=int, choices=[1, 2, 3], default=1, help='Fresh incoming-order fixture batch')
args = parser.parse_args()
if args.new_orders and args.incoming_alerts:
    parser.error('Choose only one order fixture set')
docker = ['docker', '--context', 'colima']
context = subprocess.run(docker + ['context', 'inspect', 'colima', '--format', '{{.Endpoints.docker.Host}}'],
                         capture_output=True, text=True, check=True).stdout.strip()
if context != 'unix://' + str(Path.home() / '.colima/default/docker.sock'):
    raise RuntimeError('Only the local Colima Unix socket is allowed')

sql = (ROOT / ('seed/partner-incoming-alerts-demo.sql' if args.incoming_alerts else 'seed/partner-new-orders-demo.sql' if args.new_orders else 'seed/partner-reporting-demo.sql')).read_text()

if args.incoming_alerts and args.incoming_batch > 1:
    prefix = str(args.incoming_batch + 2)
    for suffix in ['00','09','01','02','10','11']:
        sql = sql.replace('b3'+suffix, 'b'+prefix+suffix)
    sql = sql.replace('3000+i',prefix+'000+i').replace('(10+i)',f'({args.incoming_batch * 10}+i)')


def run_sql(commit):
    result = subprocess.run(docker + ['exec', '-i', 'supabase_db_flikk-local', 'psql', '-X',
                            '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1'],
                            input='BEGIN;\n' + sql + ('\nCOMMIT;' if commit else '\nROLLBACK;'),
                            capture_output=True, text=True)
    if result.returncode:
        print(result.stderr)
        raise SystemExit(result.returncode)
    print(result.stdout)


run_sql(False)
if args.apply and (args.new_orders or args.incoming_alerts):
    run_sql(True)
elif args.apply:
    # Local service key lives only in subprocess memory, never in files/output.
    clean_env = {key: os.environ[key] for key in ['PATH', 'HOME', 'TMPDIR', 'LANG'] if key in os.environ}
    clean_env['DOCKER_HOST'] = context
    status = subprocess.run(['supabase', 'status', '-o', 'env'], cwd=ROOT.parent,
                            env=clean_env, capture_output=True, text=True, check=True)
    values = dict(re.findall(r'^([A-Z_]+)="([^"\n]*)"$', status.stdout, re.M))
    local_url = values.get('API_URL', '')
    parsed = urlparse(local_url)
    if parsed.scheme != 'http' or parsed.hostname != '127.0.0.1' or parsed.port != 54321 or local_url.rstrip('/') != 'http://127.0.0.1:54321':
        raise RuntimeError('Expected the loopback-only local Supabase gateway')
    service_key = values.get('SERVICE_ROLE_KEY')
    if not service_key:
        raise RuntimeError('Local fixture storage credentials unavailable')
    child_env = {**clean_env, 'LOCAL_FIXTURE_SUPABASE_URL': local_url,
                 'LOCAL_FIXTURE_SERVICE_ROLE_KEY': service_key}
    result = subprocess.run(['node', str(ROOT / 'scripts/seed-partner-reporting-receipts.mjs')],
                            cwd=ROOT, env=child_env, capture_output=True, text=True)
    print(result.stdout.replace(service_key, '[redacted]'))
    if result.returncode:
        raise RuntimeError('Local receipt upload failed; database fixtures were not committed')
    run_sql(True)
else:
    print('Check passed. Fixture data was rolled back; no receipts uploaded.')
