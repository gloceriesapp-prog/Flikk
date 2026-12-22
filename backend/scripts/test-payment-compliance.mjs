// Disposable PostgreSQL only; no dotenv or remote connections.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const work=mkdtempSync(join(tmpdir(),'payment-compliance-db-')), data=join(work,'data'); let started=false;
const run=(cmd,args,input)=>execFileSync(process.platform==='darwin'&&['initdb','pg_ctl'].includes(cmd)?`/opt/homebrew/opt/postgresql@17/bin/${cmd}`:cmd,args,{input,encoding:'utf8',stdio:['pipe','pipe','pipe']});
const sql=input=>run('psql',['-X','-q','-v','ON_ERROR_STOP=1','-h',work,'-p','65447','-d','postgres'],input);
try {
 run('initdb',['-D',data,'--no-locale','--encoding=UTF8','--auth-local=trust','--auth-host=reject']);
 run('pg_ctl',['-D',data,'-l',join(work,'postgres.log'),'-o',`-k ${work} -h "" -p 65447`,'-w','start']);started=true;
 sql(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
 CREATE TABLE stores(id uuid PRIMARY KEY,name text,address_line text,city text,state text,district text,fssai_number text,gst_number text,is_active boolean,rating numeric);
 CREATE TABLE riders(is_active boolean);
 CREATE TABLE orders(id uuid PRIMARY KEY,store_id uuid,status text,payment_method text,provider_payment_id text,checkout_payment_rejected boolean DEFAULT false,placed_at timestamptz DEFAULT now(),delivered_at timestamptz);
 CREATE TABLE scheduled_work(name text PRIMARY KEY,interval_seconds integer,catch_up boolean,next_run_at timestamptz);
 CREATE FUNCTION record_admin_control(text,text,jsonb,text) RETURNS void LANGUAGE sql AS $$ SELECT $$;
 INSERT INTO stores VALUES('00000000-0000-4000-8000-000000000001','Original seller','Street','City','State','District','12345678901234','29ABCDE1234F1Z5',true,5);`);
 for(const name of ['20261204150000_payment_compliance_receipts.sql','20261204151000_payment_capture_reconciliation.sql'])sql(readFileSync(new URL(`../migrations/${name}`,import.meta.url),'utf8'));
 sql(`INSERT INTO orders(id,store_id,status,payment_method,provider_payment_id) VALUES
 ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','placed','online',NULL),
 ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','placed','cod',NULL),
 ('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','placed','online','pay_verified');
 UPDATE stores SET name='Changed seller';
 DO $$ DECLARE page jsonb; next_page jsonb; token uuid; BEGIN
 IF (SELECT seller_snapshot->>'name' FROM orders LIMIT 1)<>'Original seller' THEN RAISE EXCEPTION 'Seller history drifted'; END IF;
 IF (admin_overview_stats()->>'totalOrdersToday')::integer<>2 THEN RAISE EXCEPTION 'Unpaid order counted as confirmed'; END IF;
 BEGIN UPDATE orders SET seller_snapshot='{}'; RAISE EXCEPTION 'Snapshot accepted a change'; EXCEPTION WHEN raise_exception THEN IF SQLERRM='Snapshot accepted a change' THEN RAISE; END IF; END;
 IF has_function_privilege('authenticated','claim_payment_ledger_page()','EXECUTE') OR has_table_privilege('authenticated','payment_capture_inbox','SELECT') THEN RAISE EXCEPTION 'Public payment evidence access'; END IF;
 page:=claim_payment_ledger_page();token:=(page->>'token')::uuid;
 IF claim_payment_ledger_page() IS NOT NULL THEN RAISE EXCEPTION 'Concurrent ledger lease'; END IF;
 IF finish_payment_ledger_page(gen_random_uuid(),0,100) THEN RAISE EXCEPTION 'Wrong worker checkpoint accepted'; END IF;
 IF NOT renew_payment_ledger_page(token) OR NOT finish_payment_ledger_page(token,0,100) THEN RAISE EXCEPTION 'Valid worker rejected'; END IF;
 next_page:=claim_payment_ledger_page();
 IF (next_page->>'offset')::int<>100 OR next_page->>'to'<>page->>'to' THEN RAISE EXCEPTION 'Page cursor lost'; END IF;
 IF NOT finish_payment_ledger_page((next_page->>'token')::uuid,100,0) THEN RAISE EXCEPTION 'Final page rejected'; END IF;
 IF (SELECT page_offset FROM payment_reconciliation_cursor)<>0 THEN RAISE EXCEPTION 'Cursor did not reset'; END IF;
 END $$;`);
 console.log('Payment compliance SQL passed: seller snapshots, confirmed reporting, private evidence, fenced leases and restart cursor.');
}finally{if(started)run('pg_ctl',['-D',data,'-m','immediate','-w','stop']);rmSync(work,{recursive:true,force:true});}
