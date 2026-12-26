\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated migration fixture'; END IF; END $$;
BEGIN;
DO $$ BEGIN
 ASSERT NOT has_function_privilege('anon','public.missing_migrations(text[])','EXECUTE'), 'anon can read the ledger';
 ASSERT NOT has_function_privilege('authenticated','public.missing_migrations(text[])','EXECUTE'), 'customers can read the ledger';
 ASSERT has_function_privilege('service_role','public.missing_migrations(text[])','EXECUTE'), 'the deploy cannot ask';
END $$;
CREATE SCHEMA IF NOT EXISTS ops;
CREATE TABLE IF NOT EXISTS ops.applied_migrations (file text PRIMARY KEY, sha256 text NOT NULL);
INSERT INTO ops.applied_migrations(file, sha256) VALUES ('zz_test_a.sql','x') ON CONFLICT DO NOTHING;
DO $$ BEGIN
 ASSERT public.missing_migrations(ARRAY['zz_test_a.sql']) = '{}', 'applied file reported missing';
 ASSERT public.missing_migrations(ARRAY['zz_test_b.sql','zz_test_a.sql']) = ARRAY['zz_test_b.sql'], 'missing file not reported';
END $$;
ROLLBACK;
SELECT 'Deploy migration check passed' AS result;
