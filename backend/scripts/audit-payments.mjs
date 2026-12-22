// Runtime-only credentials (asm-exec); aggregate/schema queries, never row data.
import { execFileSync } from 'node:child_process';
const expected=process.env.EXPECTED_SUPABASE_PROJECT||'cdnfpaolzkpqetmmpyzh';
try {
 const connection=new URL(process.env.DATABASE_URL||'');
 if (!['postgresql:','postgres:'].includes(connection.protocol) || ![connection.hostname,decodeURIComponent(connection.username)].some(value=>value.includes(expected))) throw new Error('target');
 const env={...process.env,PGHOST:connection.hostname,PGPORT:connection.port||'5432',PGUSER:decodeURIComponent(connection.username),PGPASSWORD:decodeURIComponent(connection.password),PGDATABASE:connection.pathname.slice(1)||'postgres',PGSSLMODE:'verify-full',PGSSLROOTCERT:process.env.PGSSLROOTCERT||'system',PGCONNECT_TIMEOUT:'10'};
 const query=`BEGIN READ ONLY; SET LOCAL statement_timeout='10s';
 SELECT jsonb_build_object(
 'unpaid_online_fulfilment',count(*) FILTER(WHERE payment_method='online' AND provider_payment_id IS NULL AND status IN('packed','out_for_delivery','delivered')),
 'rejected_capture_fulfilment',count(*) FILTER(WHERE checkout_payment_rejected AND status IN('packed','out_for_delivery','delivered')),
 'expired_online_pending',count(*) FILTER(WHERE payment_method='online' AND provider_payment_id IS NULL AND status='placed' AND reservation_expires_at<now()-interval '15 minutes')) FROM public.orders;
 SELECT jsonb_build_object('table',c.relname,'rls',c.relrowsecurity,'anonymous_write',has_table_privilege('anon',c.oid,'INSERT,UPDATE,DELETE'),'authenticated_write',has_table_privilege('authenticated',c.oid,'INSERT,UPDATE,DELETE')) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN('orders','trips','checkout_payment_sessions','checkout_payment_incidents','payment_capture_inbox','order_refund_jobs','trip_refunds');
 SELECT jsonb_build_object('unresolved_capture_count',count(*)) FROM public.payment_capture_inbox WHERE state IN('unmatched','review');
 COMMIT;`;
 const out=execFileSync('psql',['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-c',query],{env,encoding:'utf8',stdio:['ignore','pipe','pipe']});
 process.stdout.write(out);
} catch { console.error('Payment audit did not complete: verify Mumbai runtime credentials, TLS trust and the required schema. No credential or customer values were printed.');process.exitCode=1; }
