\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated migration fixture'; END IF; END $$;
BEGIN;
DO $$ BEGIN
 ASSERT (SELECT relrowsecurity FROM pg_class WHERE oid='public.admin_otp_trusted_challenges'::regclass), 'RLS off';
 ASSERT NOT has_table_privilege('anon','public.admin_otp_trusted_challenges','SELECT'), 'anon can read';
 ASSERT NOT has_table_privilege('authenticated','public.admin_otp_trusted_challenges','SELECT'), 'customers can read';
 ASSERT NOT has_function_privilege('authenticated','public.claim_admin_otp_trusted_attempt(uuid,integer)','EXECUTE'), 'customers can spend attempts';
 ASSERT has_function_privilege('service_role','public.claim_admin_otp_trusted_attempt(uuid,integer)','EXECUTE'), 'admin cannot check codes';
END $$;
INSERT INTO auth.users(id) VALUES ('00000000-0000-4000-8000-00000000ad01');
INSERT INTO admin_otp_trusted_challenges(user_id,code_hash,expires_at) VALUES ('00000000-0000-4000-8000-00000000ad01',repeat('a',64),now()+interval '10 minutes');
DO $$ DECLARE n int; BEGIN
 FOR i IN 1..7 LOOP PERFORM * FROM claim_admin_otp_trusted_attempt('00000000-0000-4000-8000-00000000ad01',5); END LOOP;
 SELECT attempts INTO n FROM admin_otp_trusted_challenges WHERE user_id='00000000-0000-4000-8000-00000000ad01';
 ASSERT n=5, 'guess cap not enforced';
END $$;
ROLLBACK;
SELECT 'Admin sign-in lane checks passed' AS result;
