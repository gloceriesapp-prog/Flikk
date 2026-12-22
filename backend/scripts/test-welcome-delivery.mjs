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

} catch(error) { console.error(error.stderr?.toString() || error.message);process.exitCode=1; }
finally { if(started) {try {run('pg_ctl',['-D',data,'-m','fast','-w','stop']);rmSync(work,{recursive:true,force:true});}catch{console.error('Could not stop disposable PostgreSQL at '+work);process.exitCode=1;}} else rmSync(work,{recursive:true,force:true}); }
