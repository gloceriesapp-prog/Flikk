// Disposable PostgreSQL only. Never reads dotenv or connects to a hosted DB.
import { execFileSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const work=mkdtempSync(join(tmpdir(),'welcome-delivery-db-')); const data=join(work,'data'); let started=false;
const run=(cmd,args,input)=>execFileSync(['initdb','pg_ctl'].includes(cmd) && process.platform==='darwin' ? '/opt/homebrew/opt/postgresql@17/bin/'+cmd : cmd,args,{input,encoding:'utf8',stdio:['pipe','pipe','pipe']});
const args=['-X','-q','-v','ON_ERROR_STOP=1','-h',work,'-p','65438','-d','postgres'];
const sql=input=>run('psql',args,input);
const uuid=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const customer=uuid(1),other=uuid(2),session=uuid(10),device=uuid(20);
const check=(condition,message)=>`DO $$ BEGIN IF NOT (${condition}) THEN RAISE EXCEPTION '${message}'; END IF; END $$;`;
const attempt=(n,c=customer,s=session,amount=27)=>`SELECT create_checkout_attempt('${c}','${uuid(100+n)}','fingerprint','order',jsonb_build_object('p_item_total',100,'p_delivery_fee',0,'p_handling_fee',6,'p_total',106,'p_welcome',jsonb_build_object('sessionId','${s}','version',1,'waived',${amount},'distanceKm',2)));`;
try {
 run('initdb',['-D',data,'--no-locale','--encoding=UTF8','--auth-local=trust','--auth-host=reject']);
 run('pg_ctl',['-D',data,'-l',join(work,'postgres.log'),'-o',`-k ${work} -h "" -p 65438`,'-w','start']); started=true;
 sql(`CREATE EXTENSION pgcrypto; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
 CREATE TABLE users(id uuid PRIMARY KEY,phone text,role text);
 CREATE TABLE delivery_settings(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),handling_fee numeric NOT NULL DEFAULT 6); INSERT INTO delivery_settings DEFAULT VALUES;
 CREATE TABLE orders(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),customer_id uuid,trip_id uuid,status text DEFAULT 'placed');
 CREATE TABLE trips(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),customer_id uuid,status text DEFAULT 'placed');
 CREATE TABLE checkout_attempts(customer_id uuid,attempt_id uuid,fingerprint text,kind text,result jsonb,abandoned boolean DEFAULT false,PRIMARY KEY(customer_id,attempt_id));
 CREATE FUNCTION create_checkout_attempt(p_customer_id uuid,p_attempt_id uuid,p_fingerprint text,p_kind text,p_args jsonb) RETURNS jsonb LANGUAGE plpgsql AS $$
 DECLARE r jsonb; BEGIN
 INSERT INTO checkout_attempts VALUES(p_customer_id,p_attempt_id,p_fingerprint,p_kind,NULL,false) ON CONFLICT DO NOTHING;
 SELECT result INTO r FROM checkout_attempts WHERE customer_id=p_customer_id AND attempt_id=p_attempt_id FOR UPDATE;
 IF r IS NOT NULL THEN RETURN jsonb_build_object('replayed',true,'result',r); END IF;
 IF p_kind='trip' THEN INSERT INTO trips(customer_id) VALUES(p_customer_id) RETURNING to_jsonb(trips.*) INTO r;
 ELSE INSERT INTO orders(customer_id) VALUES(p_customer_id) RETURNING to_jsonb(orders.*) INTO r; END IF;
 UPDATE checkout_attempts SET result=r WHERE customer_id=p_customer_id AND attempt_id=p_attempt_id;
 RETURN jsonb_build_object('replayed',false,'result',r); END $$;
 INSERT INTO users VALUES('${customer}','+919876543210','customer'),('${other}','+919876543211','customer');`);
 sql(readFileSync(new URL('../migrations/20261203090000_welcome_delivery.sql',import.meta.url),'utf8'));
 sql(check(`(SELECT NOT (welcome_offer->>'enabled')::boolean FROM delivery_settings)`,'Migration activated offer'));
 sql(`UPDATE delivery_settings SET welcome_offer=jsonb_set(welcome_offer,'{enabled}','true');
 INSERT INTO welcome_delivery_devices(id,provider,key_hash,sync_state) VALUES('${device}','apple','test-device','ready');
 INSERT INTO welcome_delivery_sessions(id,customer_id,device_id,expires_at) VALUES('${session}','${customer}','${device}',now()+interval '1 hour'),('${uuid(11)}','${other}','${device}',now()+interval '1 hour');`);
 sql(check(`welcome_delivery_status('${customer}',NULL)->>'status'='verification_required'`,'Unverified device was granted'));
 sql(check(`welcome_delivery_status('${other}','${session}')->>'status'='verification_required'`,'Session crossed accounts'));
 sql(attempt(1));sql(attempt(1));
 sql(check(`(SELECT count(*) FROM welcome_delivery_redemptions)=1`,'Retry redeemed twice'));
 sql(check(`(welcome_delivery_status('${customer}','${session}')->>'remaining')::int=2`,'Reserved reward not counted'));
 sql(attempt(2));
 // Race two independent connections for the last device benefit, using two phones.
 const asyncRun=promisify(execFile);
 const race=await Promise.allSettled([attempt(3),attempt(4,other,uuid(11))].map(statement=>asyncRun('psql',[...args,'-c',statement])));
 if(race.filter(r=>r.status==='fulfilled').length!==1) throw new Error('Last reward concurrency failed');
 sql(check(`(SELECT count(*) FROM welcome_delivery_redemptions)=3`,'Device overspent'));
 sql(`UPDATE orders SET status='cancelled' WHERE id=(SELECT target_id FROM welcome_delivery_redemptions ORDER BY created_at LIMIT 1);`);
 sql(check(`(SELECT count(*) FROM welcome_delivery_redemptions WHERE state='released')=1`,'Cancellation did not restore'));
 sql(attempt(5));
 sql(`UPDATE orders SET status='delivered' WHERE id=(SELECT target_id FROM welcome_delivery_redemptions WHERE state='reserved' ORDER BY created_at LIMIT 1);`);
 sql(check(`(SELECT count(*) FROM welcome_delivery_redemptions WHERE state='consumed')=1`,'Delivery did not consume'));
 // No trigger on payment errors: only a terminal order state releases.
 sql(check(`(SELECT count(*) FROM welcome_delivery_redemptions WHERE state='reserved')=2`,'Pending reservation lost'));
 sql(`UPDATE delivery_settings SET welcome_offer=jsonb_set(welcome_offer,'{budget}','27');`);
 sql(check(`welcome_delivery_status('${other}','${uuid(11)}')->>'status'='exhausted'`,'Budget ignored'));
 sql(check(`NOT has_table_privilege('authenticated','welcome_delivery_redemptions','UPDATE') AND NOT has_function_privilege('anon','welcome_delivery_status(uuid,uuid)','EXECUTE')`,'Promotion access leaked'));
 // All 4 states: mobile history persists without a user FK, shared device state,
 // disabled campaigns, expired sessions, immutable config version checks.
 sql(`UPDATE welcome_delivery_sessions SET expires_at=now()-interval '1 second'; UPDATE delivery_settings SET welcome_offer=jsonb_set(welcome_offer,'{budget}','null');`);
 sql(check(`welcome_delivery_status('${customer}','${session}')->>'status'='verification_required'`,'Expired session accepted'));
 sql(`UPDATE delivery_settings SET welcome_offer=jsonb_set(welcome_offer,'{enabled}','false');`);
 sql(check(`welcome_delivery_status('${customer}','${session}')->>'status'='inactive'`,'Inactive offer advertised'));
 sql(attempt(1));
 sql(check(`(SELECT count(*) FROM welcome_delivery_redemptions)=4`,'Replay after campaign change spent reward'));
 // Fresh independent device for multi-store and failed-delivery scenarios.
 sql(`UPDATE delivery_settings SET welcome_offer=jsonb_set(jsonb_set(welcome_offer,'{enabled}','true'),'{limit}','3');
 INSERT INTO users VALUES('${uuid(3)}','+919876543212','customer');
 INSERT INTO welcome_delivery_devices(id,provider,key_hash,sync_state) VALUES('${uuid(21)}','google','second-device','ready');
 INSERT INTO welcome_delivery_sessions(id,customer_id,device_id,expires_at) VALUES('${uuid(12)}','${uuid(3)}','${uuid(21)}',now()+interval '1 hour');`);
 sql(`UPDATE delivery_settings SET welcome_offer=jsonb_set(welcome_offer,'{budget}','1');`);
 sql(check(`welcome_delivery_status('${uuid(3)}','${uuid(12)}')->>'status'='exhausted'`,'Budget failed for otherwise eligible new device'));
 sql(`UPDATE delivery_settings SET welcome_offer=jsonb_set(welcome_offer,'{budget}','null');`);
 sql(check(`(welcome_delivery_status('${uuid(3)}','${uuid(12)}')->>'remaining')::int=3`,'Fresh device not eligible'));
 const trip = n=>attempt(n,uuid(3),uuid(12)).replace("'fingerprint','order'","'fingerprint','trip'");
 sql(trip(10));
 sql(`INSERT INTO orders(customer_id,trip_id,status) SELECT '${uuid(3)}',target_id,'placed' FROM welcome_delivery_redemptions WHERE attempt_id='${uuid(110)}';
 INSERT INTO orders(customer_id,trip_id,status) SELECT '${uuid(3)}',target_id,'placed' FROM welcome_delivery_redemptions WHERE attempt_id='${uuid(110)}';
 UPDATE orders SET status='delivered' WHERE id=(SELECT id FROM orders WHERE trip_id IS NOT NULL LIMIT 1);`);
 sql(check(`(SELECT state FROM welcome_delivery_redemptions WHERE attempt_id='${uuid(110)}')='reserved'`,'Partial trip settled too soon'));
 sql(`UPDATE orders SET status='cancelled' WHERE trip_id IS NOT NULL AND status='placed';`);
 sql(check(`(SELECT state FROM welcome_delivery_redemptions WHERE attempt_id='${uuid(110)}')='consumed'`,'Partially delivered trip restored benefit'));
 sql(attempt(11,uuid(3),uuid(12)));
 sql(`UPDATE orders SET status='failed' WHERE id=(SELECT target_id FROM welcome_delivery_redemptions WHERE attempt_id='${uuid(111)}');`);
 sql(check(`(SELECT state FROM welcome_delivery_redemptions WHERE attempt_id='${uuid(111)}')='consumed'`,'Default failed policy ignored'));
 sql(`SELECT correct_welcome_delivery('test-admin','Verified support correction',(SELECT id FROM welcome_delivery_redemptions WHERE attempt_id='${uuid(111)}'));`);
 sql(check(`(SELECT state FROM welcome_delivery_redemptions WHERE attempt_id='${uuid(111)}')='released'`,'Audited correction not applied'));
 sql(`UPDATE delivery_settings SET welcome_offer=jsonb_set(welcome_offer,'{failedDeliveryPolicy}','"restore"');`);
 sql(attempt(12,uuid(3),uuid(12)));
 sql(`UPDATE orders SET status='failed' WHERE id=(SELECT target_id FROM welcome_delivery_redemptions WHERE attempt_id='${uuid(112)}');`);
 sql(check(`(SELECT state FROM welcome_delivery_redemptions WHERE attempt_id='${uuid(112)}')='released'`,'Restore failed policy ignored'));
 // Historical completed deliveries count only once per trip, and survive account deletion.
 sql(`INSERT INTO users VALUES('${uuid(4)}','+919876543213','customer');
 INSERT INTO orders(customer_id,status) VALUES('${uuid(4)}','delivered'),('${uuid(4)}','delivered'),('${uuid(4)}','delivered');
 INSERT INTO welcome_delivery_sessions(id,customer_id,device_id,expires_at) VALUES('${uuid(13)}','${uuid(4)}','${uuid(21)}',now()+interval '1 hour');`);
 sql(check(`welcome_delivery_status('${uuid(4)}','${uuid(13)}')->>'status'='exhausted'`,'Historical deliveries reset allowance'));
 sql(`DELETE FROM users WHERE id='${uuid(4)}'; INSERT INTO users VALUES('${uuid(5)}','+919876543213','customer');
 INSERT INTO welcome_delivery_sessions(id,customer_id,device_id,expires_at) VALUES('${uuid(14)}','${uuid(5)}','${uuid(21)}',now()+interval '1 hour');`);
 sql(check(`welcome_delivery_status('${uuid(5)}','${uuid(14)}')->>'status'='exhausted'`,'Account recreation reset allowance'));
 sql(`SELECT save_welcome_delivery_offer('test-admin','Reduce allowance without reset',1,(SELECT jsonb_set(welcome_offer,'{limit}','1') FROM delivery_settings));`);
 sql(check(`(SELECT (welcome_offer->>'version')::int FROM delivery_settings)=2`,'Config version not advanced'));
 sql(check(`(SELECT count(*) FROM welcome_delivery_redemptions)>0`,'Config edit cleared history'));
 // Apply the forward migration after testing the original device-gated schema.
 sql(readFileSync(new URL('../migrations/20261203100000_welcome_phone_only.sql',import.meta.url),'utf8'));
 sql(`UPDATE delivery_settings SET welcome_offer=welcome_offer||'{"enabled":true,"limit":3,"version":3,"budget":null,"failedDeliveryPolicy":"consume"}'::jsonb;
 INSERT INTO users VALUES('${uuid(30)}','+919700000001','customer'),('${uuid(31)}','9700000001','customer'),('${uuid(32)}','+919700000002','customer');`);
 const phoneAttempt=(n,c=uuid(30),kind='order')=>`SELECT create_checkout_attempt('${c}','${uuid(1000+n)}','phone-fingerprint','${kind}',jsonb_build_object('p_item_total',100,'p_delivery_fee',0,'p_handling_fee',0,'p_total',100,'p_welcome',jsonb_build_object('identityMode','phone','version',3,'waived',33,'waivedDelivery',27,'waivedHandling',6,'distanceKm',2)));`;
 const remaining=c=>`(welcome_delivery_status('${c}',NULL)->>'remaining')::int`;
 const reject=statement=>{try{sql(statement);}catch(error){if(error.stderr?.toString().includes('P0420')||error.stderr?.toString().includes('Welcome'))return;throw error;}throw new Error('Expected stale/ineligible waiver rejection');};
 sql(check(`${remaining(uuid(30))}=3`,'Phone-only eligibility still requires a device'));
 sql(phoneAttempt(1));sql(phoneAttempt(1));sql(phoneAttempt(2,uuid(31)));
 sql(check(`${remaining(uuid(30))}=1 AND ${remaining(uuid(31))}=1`,'Equivalent phone formats did not share usage'));
 const phoneRace=await Promise.allSettled([phoneAttempt(3),phoneAttempt(4,uuid(31))].map(statement=>asyncRun('psql',[...args,'-c',statement])));
 if(phoneRace.filter(r=>r.status==='fulfilled').length!==1)throw new Error('Phone last-slot race overspent');
 sql(check(`${remaining(uuid(30))}=0`,'Phone allowance exceeded three'));
 reject(phoneAttempt(5));
 sql(check(`${remaining(uuid(32))}=3`,'Different phones shared a device restriction'));
 sql(check(`(SELECT count(*) FROM welcome_delivery_redemptions WHERE device_id IS NULL)=3`,'Phone redemption acquired a fake device'));
 sql(check(`(SELECT sum(waived) FROM welcome_delivery_redemptions WHERE device_id IS NULL)=99`,'Handling omitted from subsidy accounting'));
 // Normal fee-bearing fourth checkout remains available with no welcome payload.
 sql(`SELECT create_checkout_attempt('${uuid(30)}','${uuid(1050)}','paid','order','{"p_item_total":100,"p_delivery_fee":27,"p_handling_fee":6,"p_total":133}');`);
 // Cancelling a reward restores one slot. Payment retries do not release it.
 sql(`UPDATE orders SET status='cancelled' WHERE id=(SELECT target_id FROM welcome_delivery_redemptions WHERE attempt_id='${uuid(1001)}');`);
 sql(check(`${remaining(uuid(30))}=0`,'Pending paid fourth checkout was ignored'));
 sql(`UPDATE orders SET status='cancelled' WHERE id=(SELECT result->>'id' FROM checkout_attempts WHERE attempt_id='${uuid(1050)}')::uuid;`);
 sql(check(`${remaining(uuid(30))}=1`,'Cancelled reward did not restore phone slot'));
 sql(phoneAttempt(6));
 // Both fees must be waived together. Reject stale pre-migration envelopes.
 reject(phoneAttempt(7,uuid(32)).replace("'p_handling_fee',0","'p_handling_fee',6"));
 reject(phoneAttempt(7,uuid(32)).replace("'identityMode','phone'","'identityMode','device'"));
 sql(`UPDATE delivery_settings SET welcome_offer=jsonb_set(welcome_offer,'{budget}','1');`);
 reject(phoneAttempt(7,uuid(32)));
 sql(`UPDATE delivery_settings SET welcome_offer=jsonb_set(welcome_offer,'{budget}','null');`);
 // Delivered orders consume, partial trips settle once, failures follow policy.
 sql(phoneAttempt(8,uuid(32),'trip'));
 sql(`INSERT INTO orders(customer_id,trip_id) SELECT '${uuid(32)}',target_id FROM welcome_delivery_redemptions WHERE attempt_id='${uuid(1008)}';
 INSERT INTO orders(customer_id,trip_id) SELECT '${uuid(32)}',target_id FROM welcome_delivery_redemptions WHERE attempt_id='${uuid(1008)}';
 UPDATE orders SET status='delivered' WHERE id=(SELECT id FROM orders WHERE trip_id=(SELECT target_id FROM welcome_delivery_redemptions WHERE attempt_id='${uuid(1008)}') LIMIT 1);`);
 sql(check(`(SELECT state FROM welcome_delivery_redemptions WHERE attempt_id='${uuid(1008)}')='reserved'`,'Phone partial trip settled early'));
 sql(`UPDATE orders SET status='cancelled' WHERE trip_id=(SELECT target_id FROM welcome_delivery_redemptions WHERE attempt_id='${uuid(1008)}') AND status='placed';`);
 sql(check(`(SELECT state FROM welcome_delivery_redemptions WHERE attempt_id='${uuid(1008)}')='consumed'`,'Phone partial trip did not consume'));
 sql(`SELECT correct_welcome_delivery('test-admin','Phone support correction',(SELECT id FROM welcome_delivery_redemptions WHERE attempt_id='${uuid(1008)}'));`);
 sql(check(`${remaining(uuid(32))}=3`,'Phone correction failed without device sync'));
 // Deleting/recreating accounts does not reset reservations or delivered history.
 sql(`DELETE FROM users WHERE id='${uuid(30)}'; DELETE FROM users WHERE id='${uuid(31)}'; INSERT INTO users VALUES('${uuid(33)}','+919700000001','customer');`);
 sql(check(`${remaining(uuid(33))}=0`,'Phone recreation reset usage'));
 sql(`INSERT INTO users VALUES('${uuid(34)}','+919700000003','customer');
 INSERT INTO orders(customer_id,status) VALUES('${uuid(34)}','delivered'),('${uuid(34)}','delivered');`);
 sql(check(`${remaining(uuid(34))}=1`,'Pre-rollout delivered history ignored'));
 // Paid delivery after first enrollment counts once, even while paused.
 sql(`UPDATE delivery_settings SET welcome_offer=jsonb_set(welcome_offer,'{enabled}','false');
 INSERT INTO orders(id,customer_id,status) VALUES('${uuid(2000)}','${uuid(34)}','placed');
 UPDATE orders SET status='delivered' WHERE id='${uuid(2000)}'; UPDATE orders SET status='delivered' WHERE id='${uuid(2000)}';
 DELETE FROM users WHERE id='${uuid(34)}'; INSERT INTO users VALUES('${uuid(35)}','9700000003','customer');
 UPDATE delivery_settings SET welcome_offer=jsonb_set(welcome_offer,'{enabled}','true');`);
 sql(check(`${remaining(uuid(35))}=0`,'Paid history or account recreation reset allowance'));
 // Deletion preserves history even before the first eligibility lookup.
 sql(`INSERT INTO users VALUES('${uuid(36)}','+919700000004','customer');
 INSERT INTO orders(customer_id,status) VALUES('${uuid(36)}','delivered'); DELETE FROM users WHERE id='${uuid(36)}';
 INSERT INTO users VALUES('${uuid(37)}','+919700000004','customer');`);
 sql(check(`${remaining(uuid(37))}=2`,'Deletion before enrollment lost history'));
 sql(check(`NOT has_table_privilege('authenticated','welcome_delivery_paid_usage','SELECT') AND NOT has_function_privilege('anon','welcome_delivery_enroll_mobile(uuid)','EXECUTE')`,'Phone history leaked'));
 // Latest policy: delivery is free three times; handling is always charged.
 sql(readFileSync(new URL('../migrations/20261203110000_welcome_delivery_only.sql',import.meta.url),'utf8'));
 sql(check(`(SELECT NOT (welcome_offer->>'enabled')::boolean FROM delivery_settings)`,'Policy migration activated campaign'));
 sql(`UPDATE delivery_settings SET welcome_offer=welcome_offer||'{"enabled":true,"limit":3,"version":4,"budget":null}'::jsonb;
 INSERT INTO users VALUES('${uuid(60)}','+919700000060','customer'),('${uuid(61)}','9700000060','customer'),('${uuid(62)}','+919700000062','customer');`);
 const deliveryAttempt=(n,c=uuid(60),handling=6)=>`SELECT create_checkout_attempt('${c}','${uuid(3000+n)}','delivery-fingerprint','order',jsonb_build_object('p_item_total',100,'p_delivery_fee',0,'p_handling_fee',${handling},'p_total',100+${handling},'p_welcome',jsonb_build_object('identityMode','phone','feeScope','delivery_only','version',4,'waived',27,'waivedDelivery',27,'waivedHandling',0,'distanceKm',2)));`;
 sql(check(`welcome_delivery_status('${uuid(60)}',NULL)->>'feeScope'='delivery_only'`,'Delivery-only policy not returned'));
 reject(deliveryAttempt(1,uuid(60),0));
 reject(deliveryAttempt(1).replace("'waivedHandling',0","'waivedHandling',6"));
 sql(deliveryAttempt(1));sql(deliveryAttempt(1));sql(deliveryAttempt(2,uuid(61)));
 const deliveryRace=await Promise.allSettled([deliveryAttempt(3),deliveryAttempt(4,uuid(61))].map(statement=>asyncRun('psql',[...args,'-c',statement])));
 if(deliveryRace.filter(r=>r.status==='fulfilled').length!==1)throw new Error('Delivery-only last-slot race overspent');
 sql(check(`${remaining(uuid(60))}=0`,'Delivery-only allowance exceeded three'));
 reject(deliveryAttempt(5));
 sql(check(`(SELECT sum(waived) FROM welcome_delivery_redemptions WHERE attempt_id IN('${uuid(3001)}','${uuid(3002)}','${uuid(3003)}','${uuid(3004)}'))=81`,'Subsidy included handling fee'));
 sql(check(`(SELECT bool_and(snapshot->>'handlingFee'='6' AND snapshot->>'waivedHandling'='0') FROM welcome_delivery_redemptions WHERE attempt_id IN('${uuid(3001)}','${uuid(3002)}','${uuid(3003)}','${uuid(3004)}'))`,'Handling missing from reservation snapshot'));
 sql(`SELECT create_checkout_attempt('${uuid(60)}','${uuid(3050)}','normal-fees','order','{"p_item_total":100,"p_delivery_fee":27,"p_handling_fee":6,"p_total":133}');`);
 // Admin changes to normal handling invalidate stale quotes at commit time.
 sql(`UPDATE delivery_settings SET handling_fee=9;`);
 reject(deliveryAttempt(6,uuid(62)));
 sql(deliveryAttempt(6,uuid(62),9));
 // Admin can change the allowance without resetting existing phone usage.
 sql(`SELECT save_welcome_delivery_offer('test-admin','Reduce free delivery allowance',4,(SELECT jsonb_set(welcome_offer,'{limit}','2') FROM delivery_settings));`);
 sql(check(`${remaining(uuid(62))}=1`,'Admin limit edit reset or ignored usage'));
 // Conditional handling: new free deliveries charge 9, historical replays keep 6.
 sql(readFileSync(new URL('../migrations/20261204090000_conditional_handling_fee.sql',import.meta.url),'utf8'));
 sql(check(`(SELECT handling_fee=6.70 AND free_delivery_handling_fee=9 FROM delivery_settings)`,'Conditional handling defaults incorrect'));
 sql(deliveryAttempt(1));
 const conditionalAttempt=(n,fee)=>deliveryAttempt(n,uuid(62),fee).replace("'version',4", "'version',5");
 reject(conditionalAttempt(70,6.7));
 sql(conditionalAttempt(70,9));sql(conditionalAttempt(70,9));
 sql(check(`(SELECT count(*) FROM welcome_delivery_redemptions WHERE attempt_id='${uuid(3070)}')=1`,'Conditional handling replay duplicated allowance'));
 sql(`UPDATE delivery_settings SET free_delivery_handling_fee=11; INSERT INTO users VALUES('${uuid(63)}','+919700000063','customer');`);
 reject(deliveryAttempt(71,uuid(63),9).replace("'version',4", "'version',5"));
 sql(deliveryAttempt(71,uuid(63),11).replace("'version',4", "'version',5"));
 sql(check(`(SELECT snapshot->>'handlingFee'='11' AND waived=27 FROM welcome_delivery_redemptions WHERE attempt_id='${uuid(3071)}')`,'Conditional handling was waived or not stored'));
 console.log('PASS: all policy migrations, phone-only first-three delivery waivers, handling always charged, same-phone concurrency/retries, fourth paid checkout, Admin fee/allowance changes, lifecycle/history and permissions.');
 // ── Welcome Ladder (20261223120000): ordered one-time steps ────────────────
 sql(`ALTER TABLE users ADD COLUMN created_at timestamptz NOT NULL DEFAULT now(); ALTER TABLE orders ADD COLUMN placed_at timestamptz NOT NULL DEFAULT now();`);
 sql(readFileSync(new URL('../migrations/20261223120000_welcome_ladder.sql',import.meta.url),'utf8'));
 // The starting offer has three steps; these cases also cover an Admin-added gift.
 sql(`UPDATE delivery_settings SET welcome_ladder=jsonb_set(welcome_ladder,'{slots}',(welcome_ladder->'slots')||'[{"step":4,"type":"gift","amount":null,"giftItem":"Cloth bag","minCart":299,"validDays":14}]'::jsonb);`);
 sql(check(`(SELECT NOT (welcome_ladder->>'enabled')::boolean FROM delivery_settings)`,'Ladder migration activated the offer'));
 sql(check(`(SELECT count(*) FROM welcome_delivery_redemptions WHERE step IS NULL)>0 AND (SELECT welcome_offer IS NOT NULL FROM delivery_settings)`,'v1 rows or settings lost'));
 // A v1 backend still reserves its own waiver during the rollout.
 sql(`INSERT INTO users VALUES('${uuid(64)}','+919700000064','customer');`);
 sql(deliveryAttempt(72,uuid(64),11).replace("'version',4","'version',5"));

 const ladderPhones=[]; let ladderUsers=100,ladderAttempts=5000,ladderSpent=0;
 const person=(phone,created='now()')=>{const id=uuid(++ladderUsers);ladderPhones.push(phone);sql(`INSERT INTO users VALUES('${id}','+91${phone}','customer',${created});`);return id;};
 const key=n=>`${uuid(n).replace('-4000-','-4abc-')}`;
 const value=(expression)=>run('psql',[...args,'-At','-c',`SELECT ${expression}`]).trim();
 const status=(c,device=null)=>JSON.parse(value(`welcome_ladder_status('${c}',${device?`'${device}'`:'NULL'})`));
 const expect=(actual,wanted,message)=>{if(JSON.stringify(actual)!==JSON.stringify(wanted))throw new Error(`${message}: got ${JSON.stringify(actual)}, wanted ${JSON.stringify(wanted)}`);};
 const version=()=>Number(value(`welcome_ladder->>'version' FROM delivery_settings`));
 const REWARDS={1:['flat_off',50,199],2:['flat_off',30,249],3:['free_delivery',27,249],4:['gift',0,299]};
 // The checkout the backend would send for a step. overrides replace p_args keys.
 const reserve=(c,step,{device=null,kind='order',welcome={},overrides={},id=++ladderAttempts}={})=>{
  const [type,amount,min]=REWARDS[step];
  const body={p_item_total:min,p_delivery_fee:type==='free_delivery'?0:27,p_handling_fee:type==='free_delivery'?11:9,p_total:min,p_promo_code_id:null,
   p_discount_amount:type==='flat_off'?amount:0,p_welcome:{step,type,value:amount,version:version(),...welcome},p_welcome_device:device,...overrides};
  return {id:uuid(id),statement:`SELECT create_checkout_attempt('${c}','${uuid(id)}','ladder','${kind}','${JSON.stringify(body)}'::jsonb);`};
 };
 const buy=(...input)=>{const r=reserve(...input);sql(r.statement);return r.id;};
 const refuse=(...input)=>{try{sql(reserve(...input).statement);}catch(error){if(error.stderr?.toString().includes('Welcome offer changed'))return;throw error;}throw new Error('Expected the welcome reward to be refused');};
 const finish=(attemptId,state)=>sql(`UPDATE orders SET status='${state}' WHERE id=(SELECT target_id FROM welcome_delivery_redemptions WHERE attempt_id='${attemptId}');`);
 const states=c=>status(c).steps.map(s=>s.state).join();

 const early=person('9800000000');
 expect([status(early).status,value(`count(*) FROM welcome_ladder`)],['inactive','0'],'A switched-off offer started a ladder');
 refuse(early,1);
 sql(`SELECT save_welcome_ladder('test-admin','Switch on for the test',1,(SELECT welcome_ladder||'{"enabled":true}'::jsonb FROM delivery_settings));`);

 // Order, minimums, tampering.
 const a=person('9800000001'),phoneA=key(9001);
 expect([status(a,phoneA).status,status(a).current.step,states(a)],['active',1,'current,locked,locked,locked'],'New customer did not start at step 1');
 expect(Math.round((Date.parse(status(a).current.expiresAt)-Date.now())/86400000),14,'Step window is not 14 days');
 refuse(a,2);refuse(a,1,{overrides:{p_item_total:198.99}});refuse(a,1,{overrides:{p_discount_amount:60},welcome:{value:60}});
 refuse(a,1,{overrides:{p_promo_code_id:uuid(1)}});refuse(a,1,{welcome:{version:1}});refuse(a,1,{welcome:{type:'gift'}});refuse(a,1,{welcome:{value:null}});
 // Two devices race for the same step: exactly one order gets it.
 const twice=await Promise.allSettled([reserve(a,1,{device:phoneA}),reserve(a,1,{device:key(9002)})].map(r=>asyncRun('psql',[...args,'-c',r.statement])));
 if(twice.every(r=>r.status==='rejected'))throw twice[0].reason; expect(twice.filter(r=>r.status==='fulfilled').length,1,'Two devices used the same step');
 const first=value(`attempt_id FROM welcome_delivery_redemptions WHERE step=1 AND state='reserved'`);
 expect([status(a).status,status(a).current.reserved,status(a).current.step],['active',true,1],'Reserved step is not shown as in use');
 refuse(a,1);refuse(a,2);
 // Replaying the winning checkout neither fails nor reserves again.
 sql(`SELECT create_checkout_attempt('${a}','${first}','ladder','order','{"p_welcome":{"step":1}}'::jsonb);`);
 expect(value(`count(*) FROM welcome_delivery_redemptions WHERE step=1`),'1','Replay reserved twice');
 expect(value(`welcome_reward->>'amount' FROM orders WHERE id=(SELECT target_id FROM welcome_delivery_redemptions WHERE attempt_id='${first}')`),'50','Order does not show its reward');
 // Cancelled: the same step comes back with its original expiry.
 const window=status(a).current.expiresAt; finish(first,'cancelled');
 expect([status(a).current.step,status(a).current.reserved,status(a).current.expiresAt],[1,false,window],'Cancellation did not release the step');
 finish(buy(a,1,{device:phoneA}),'delivered');
 expect([states(a),status(a).current.step],['done,current,locked,locked',2],'Delivery did not unlock step 2');
 refuse(a,1);
 // Same phone, new device: continues. Account deleted and recreated: continues.
 expect(status(a,key(9003)).current.step,2,'New device restarted or blocked the ladder');
 sql(`DELETE FROM users WHERE id='${a}';`); const a2=person('9800000001');
 expect([status(a2).status,status(a2).current.step],['active',2],'Recreated account restarted the ladder');

 // Device rule: another phone cannot start on a device that used a step.
 const b=person('9800000002');
 expect(status(b,phoneA).status,'device_used','Used device started a second ladder');
 refuse(b,1,{device:phoneA});
 expect(status(b,key(9004)).status,'active','Block followed the phone to a clean device');
 // Reinstall: new install ID, same Android ID.
 const android='abcdef0123456789',c=person('9800000003'),d=person('9800000004');
 finish(buy(c,1,{device:`${key(9010)}.${android}`}),'delivered');
 expect(status(d,`${key(9011)}.${android}`).status,'device_used','Reinstall bypassed the device rule');
 expect(status(d,`${key(9011)}.9774d56d682e549c`).status,'active','Shared buggy Android ID blocked a customer');
 sql(`SELECT allow_welcome_device('test-admin','Family shares this phone','${d}');`);
 expect(status(d,`${key(9011)}.${android}`).status,'active','Support override ignored');
 // Already on the ladder: moving to a used device does not stop it.
 expect(status(c,phoneA).status,'active','Existing ladder was blocked by a device');
 sql(`UPDATE delivery_settings SET welcome_ladder=jsonb_set(welcome_ladder,'{deviceRule}','false');`);
 expect(status(b,phoneA).status,'active','Device rule cannot be switched off');
 sql(`UPDATE delivery_settings SET welcome_ladder=jsonb_set(welcome_ladder,'{deviceRule}','true');`);
 // Two phones race on one device: only one may start.
 const e=person('9800000005'),f=person('9800000006'),shared=key(9020);
 const deviceRace=await Promise.allSettled([e,f].map(p=>asyncRun('psql',[...args,'-c',reserve(p,1,{device:shared}).statement])));
 expect(deviceRace.filter(r=>r.status==='fulfilled').length,1,'Two phones started on one device');
 // Missing or invalid device key: allowed by phone, flagged.
 const g=person('9800000007'); const flagged=buy(g,1,{device:'not-a-device-key'});
 expect(value(`unverified_device FROM welcome_delivery_redemptions WHERE attempt_id='${flagged}'`),'t','Unverified device was not flagged');
 expect(value(`count(*) FROM welcome_device_links WHERE device_hash LIKE '%${key(9001)}%' OR device_hash=lower('${android}')`),'0','Raw device ID stored');

 // Whole ladder, completion once, hidden for good.
 finish(buy(a2,2),'delivered'); finish(buy(a2,3),'delivered');
 refuse(a2,4,{overrides:{p_item_total:298}});
 // Gift on a two-shop trip: the trip shows it, one shop packs it, one settle.
 const giftTrip=buy(a2,4,{kind:'trip'}),tripId=value(`target_id FROM welcome_delivery_redemptions WHERE attempt_id='${giftTrip}'`);
 expect(value(`welcome_reward->>'giftItem' FROM trips WHERE id='${tripId}'`),'Cloth bag','Trip does not show the gift');
 sql(`INSERT INTO orders(customer_id,trip_id) VALUES('${a2}','${tripId}'),('${a2}','${tripId}'); UPDATE orders SET status='delivered' WHERE id=(SELECT id FROM orders WHERE trip_id='${tripId}' LIMIT 1);`);
 expect(status(a2).status,'active','Partial trip finished the ladder');
 sql(`UPDATE orders SET status='delivered' WHERE trip_id='${tripId}';`);
 expect([status(a2).status,status(a2).showCompletion,status(a2).current],['completed',true,null],'Last delivery did not complete the ladder');
 sql(`SELECT mark_welcome_completion_seen('${a2}');`);
 expect([status(a2).status,status(a2).showCompletion],['completed',false],'Completion shown twice');
 refuse(a2,4);
 // Support restores one used step: it alone reopens.
 const restore=(attemptId)=>sql(`SELECT correct_welcome_delivery('test-admin','Order arrived damaged',(SELECT id FROM welcome_delivery_redemptions WHERE attempt_id='${attemptId}'));`);
 restore(giftTrip);
 expect([status(a2).status,states(a2),status(a2).showCompletion],['active','done,done,done,current',false],'Restored step is not usable');
 finish(buy(a2,4),'delivered'); expect(status(a2).showCompletion,false,'Completion shown again after a restore');

 // Expiry comes from timestamps: skipped, next unlocks at that moment, never back.
 const h=person('9800000008'); status(h);
 sql(`UPDATE welcome_ladder_steps SET unlocked_at=now()-interval '15 days',expires_at=now()-interval '1 day' WHERE mobile_hash=welcome_mobile_hash('${h}');`);
 expect([states(h),Math.round((Date.parse(status(h).current.expiresAt)-Date.now())/86400000)],['expired,current,locked,locked',13],'Expired step was not skipped');
 refuse(h,1);
 // Boundary: a step ending this instant is over; one second left is not.
 const setEnd=(p,end)=>sql(`UPDATE welcome_ladder_steps SET expires_at=${end} WHERE mobile_hash=welcome_mobile_hash('${p}') AND consumed_at IS NULL AND expired_at IS NULL;`);
 setEnd(h,`now()+interval '30 seconds'`); expect(status(h).current.step,2,'Step expired early'); setEnd(h,'now()'); expect(status(h).current.step,3,'Step outlived its expiry');
 // An order placed in time keeps its step even if the window ends on the way.
 const late=buy(h,3); setEnd(h,`now()-interval '1 minute'`); expect(status(h).current.reserved,true,'Reserved step expired mid-delivery');
 finish(late,'cancelled'); expect(states(h),'expired,expired,expired,current','Released step outlived its expiry');
 setEnd(h,'now()'); expect([status(h).status,status(h).showCompletion],['expired',false],'Ladder did not end after its last step expired');
 // Whole-ladder limit counts from sign-up.
 expect(status(person('9800000009',`now()-interval '61 days'`)).status,'expired','Ladder outlived 60 days from sign-up');
 const i=person('9800000010',`now()-interval '55 days'`);
 expect(Math.round((Date.parse(status(i).current.expiresAt)-Date.now())/86400000),5,'Step window runs past the ladder');

 // Existing customers: delivered orders are used steps.
 const old=person('9800000011'); sql(`INSERT INTO orders(customer_id,status) SELECT '${old}','delivered' FROM generate_series(1,4);`);
 expect([status(old).status,status(old).showCompletion],['not_eligible',false],'Existing customer was offered the ladder'); refuse(old,1);
 const one=person('9800000012'); sql(`INSERT INTO orders(customer_id,status) VALUES('${one}','delivered');`);
 expect(states(one),'done,current,locked,locked','One past order did not use one step');
 // An ordinary order (below the minimum) neither uses nor skips a step.
 const j=person('9800000013'); status(j); sql(`INSERT INTO orders(id,customer_id) VALUES('${uuid(9500)}','${j}'); UPDATE orders SET status='delivered' WHERE id='${uuid(9500)}';`);
 expect(status(j).current.step,1,'An order without the offer changed the step');

 // Failed delivery follows the setting saved on the order.
 finish(buy(j,1),'failed'); expect(status(j).current.step,2,'Failed delivery ignored "consume"');
 sql(`UPDATE delivery_settings SET welcome_ladder=jsonb_set(welcome_ladder,'{failedDeliveryPolicy}','"restore"');`);
 finish(buy(j,2),'failed'); expect([status(j).current.step,status(j).current.reserved],[2,false],'Failed delivery ignored "restore"');

 // Budget cap: a reward that does not fit is refused, a spent budget stops the offer.
 ladderSpent=Number(value(`welcome_ladder_spent()`));
 const budget=n=>sql(`UPDATE delivery_settings SET welcome_ladder=jsonb_set(welcome_ladder,'{budget}','${n}');`);
 budget(ladderSpent+29.99); refuse(j,2); budget(ladderSpent); expect(status(j).status,'inactive','Spent budget did not stop the offer');
 budget(ladderSpent+30); buy(j,2); expect(status(person('9800000014')).status,'inactive','Offer continued past its budget'); budget('null');
 // Dates.
 const dates=(start,end)=>sql(`UPDATE delivery_settings SET welcome_ladder=welcome_ladder||jsonb_build_object('startsAt',${start},'endsAt',${end});`);
 dates(`now()+interval '1 day'`,'null'); expect(status(g).status,'inactive','Offer ran before its start'); dates('null',`now()-interval '1 second'`); expect(status(g).status,'inactive','Offer ran after its end'); dates('null','null');

 // Admin edits: versioned, audited, conflict-checked, and never reset usage.
 const used=states(c);
 sql(`SELECT save_welcome_ladder('test-admin','Raise the second reward',${version()},(SELECT jsonb_set(welcome_ladder,'{slots,1,amount}','40') FROM delivery_settings));`);
 expect([states(c),status(c).current.amount],[used,40],'Saving settings reset progress or kept the old amount');
 for(const [bad,code] of [[`${version()-1},(SELECT welcome_ladder FROM delivery_settings)`,'reload'],[`${version()},(SELECT jsonb_set(welcome_ladder,'{slots}','[]') FROM delivery_settings)`,'Invalid'],[`${version()},(SELECT jsonb_set(welcome_ladder,'{slots,0,amount}','500') FROM delivery_settings)`,'Invalid']]){
  let message='';try{sql(`SELECT save_welcome_ladder('test-admin','Should be refused',${bad});`);}catch(error){message=error.stderr.toString();} if(!message.includes(code))throw new Error('Bad settings were saved: '+message);}
 expect(value(`count(*) FROM welcome_delivery_audit WHERE action='ladder_configuration'`),'2','Settings changes were not audited');
 // Removing the last step closes ladders that were waiting on it.
 const report=JSON.parse(value('welcome_ladder_report()'));
 expect([report.steps.map(s=>s.step),report.deviceBlocked>=2,report.unverifiedOrders>=1,report.sharedDevices.some(s=>s.kind==='android'&&s.phones===2),report.newCustomers>0],[[1,2,3,4],true,true,true,true],'Report is incomplete');
 const lookup=JSON.parse(value(`welcome_ladder_lookup('${a2}')`));
 expect([lookup.steps.length,lookup.devices.length>0,lookup.history.length>=5],[4,true,true],'Lookup is incomplete');
 const leaked=JSON.stringify([report,lookup]); if(ladderPhones.some(p=>leaked.includes(p))||leaked.includes(value(`welcome_mobile_hash('${a2}')`)))throw new Error('Admin report leaked a phone');
 expect(JSON.parse(value('welcome_ladder_public()')).steps.map(s=>s.type),['flat_off','flat_off','free_delivery','gift'],'Public steps are wrong');
 for(const table of ['welcome_ladder','welcome_ladder_steps','welcome_device_links'])
  sql(check(`(SELECT relrowsecurity FROM pg_class WHERE relname='${table}') AND NOT has_table_privilege('authenticated','${table}','SELECT') AND NOT has_table_privilege('anon','${table}','SELECT')`,`${table} is readable by clients`));
 for(const fn of ['welcome_ladder_status(uuid,text)','create_checkout_attempt(uuid,uuid,text,text,jsonb)','allow_welcome_device(text,text,uuid)','welcome_ladder_lookup(uuid)','welcome_ladder_advance(text,jsonb)'])
  sql(check(`NOT has_function_privilege('authenticated','${fn}','EXECUTE') AND NOT has_function_privilege('anon','${fn}','EXECUTE')`,`${fn} is callable by clients`));
 console.log('PASS: Welcome Ladder order, races, release, expiry, history, devices, completion, budget, admin changes and permissions.');

} catch(error) { console.error(error.stderr?.toString() || error.message);process.exitCode=1; }
finally { if(started) {try {run('pg_ctl',['-D',data,'-m','fast','-w','stop']);rmSync(work,{recursive:true,force:true});}catch{console.error('Could not stop disposable PostgreSQL at '+work);process.exitCode=1;}} else rmSync(work,{recursive:true,force:true}); }
