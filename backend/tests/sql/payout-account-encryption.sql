\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated fixture'; END IF; END $$;
BEGIN;
-- 20261206090000_payout_account_encryption: bank numbers stored encrypted,
-- only a mask in the plain column, admin reads audited, verification still
-- resets when the real account changes.
DO $$ BEGIN
 IF has_function_privilege('authenticated','payout_account_number(text,uuid,text)','EXECUTE')
 OR has_function_privilege('authenticated','payout_account_key()','EXECUTE') THEN RAISE EXCEPTION 'Account functions exposed'; END IF;
 IF has_table_privilege('service_role','public.payout_account_key_fallback','SELECT') THEN RAISE EXCEPTION 'Fallback key readable'; END IF;
END $$;

SET LOCAL session_replication_role=replica;
INSERT INTO zones(id,name,slug) VALUES('00000000-0000-4000-8000-000000002a00','Enc zone','enc-zone');
INSERT INTO users(id,phone,role,is_approved) VALUES('00000000-0000-4000-8000-000000002d01','+919999950001','store_owner',true);
INSERT INTO stores(id,owner_user_id,zone_id,name,category,district,lat,lng) VALUES
 ('00000000-0000-4000-8000-000000002f01','00000000-0000-4000-8000-000000002d01','00000000-0000-4000-8000-000000002a00','Enc store','grocery','Test',12.97,77.59);
SET LOCAL session_replication_role=origin;

DO $$ DECLARE s stores; BEGIN
 UPDATE stores SET payout_method='bank', payout_bank_account_number='123456789012', payout_bank_ifsc='SBIN0001234',
   payout_details_status='verified' WHERE id='00000000-0000-4000-8000-000000002f01' RETURNING * INTO s;
 IF s.payout_bank_account_number<>'XXXXXXXX9012' OR s.payout_bank_account_enc IS NULL THEN RAISE EXCEPTION 'Not masked/encrypted: %', s.payout_bank_account_number; END IF;
 IF position('123456789012' in encode(s.payout_bank_account_enc,'escape'))>0 THEN RAISE EXCEPTION 'Ciphertext holds the number'; END IF;
 IF payout_account_number('store','00000000-0000-4000-8000-000000002f01','test@gloceries.com')<>'123456789012' THEN RAISE EXCEPTION 'Decrypt wrong'; END IF;
 IF NOT EXISTS (SELECT 1 FROM admin_control_audit WHERE action='payout_account_revealed' AND target_id='00000000-0000-4000-8000-000000002f01')
 THEN RAISE EXCEPTION 'Reveal not audited'; END IF;

 -- Re-saving the mask keeps the ciphertext.
 UPDATE stores SET payout_bank_account_number='XXXXXXXX9012' WHERE id='00000000-0000-4000-8000-000000002f01';
 IF payout_account_number('store','00000000-0000-4000-8000-000000002f01','test@gloceries.com')<>'123456789012' THEN RAISE EXCEPTION 'Mask re-save lost the number'; END IF;

 -- A different account with the same last 4 still resets verification.
 UPDATE stores SET payout_details_status='verified' WHERE id='00000000-0000-4000-8000-000000002f01';
 UPDATE stores SET payout_bank_account_number='999999999012' WHERE id='00000000-0000-4000-8000-000000002f01' RETURNING * INTO s;
 IF s.payout_details_status<>'unverified' THEN RAISE EXCEPTION 'Changed account kept verification'; END IF;
 IF payout_account_number('store','00000000-0000-4000-8000-000000002f01','test@gloceries.com')<>'999999999012' THEN RAISE EXCEPTION 'New account not stored'; END IF;

 -- Junk refused; clearing clears both.
 BEGIN UPDATE stores SET payout_bank_account_number='XXXX1234' WHERE id='00000000-0000-4000-8000-000000002f01';
  RAISE EXCEPTION 'Forged mask accepted'; EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
 UPDATE stores SET payout_bank_account_number=NULL WHERE id='00000000-0000-4000-8000-000000002f01' RETURNING * INTO s;
 IF s.payout_bank_account_enc IS NOT NULL THEN RAISE EXCEPTION 'Cipher kept after clear'; END IF;
END $$;
ROLLBACK;
SELECT 'Payout account encryption verified' AS result;
