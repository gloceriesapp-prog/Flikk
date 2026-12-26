-- Price edits in the catalogue editor site are recorded in admin_control_audit.
-- The fixed list of action names needed a migration for every new audited
-- action, so it becomes a format check. Rows are still written only by
-- SECURITY DEFINER functions that the service role alone can call.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
ALTER TABLE public.admin_control_audit DROP CONSTRAINT IF EXISTS admin_control_audit_action_check;
ALTER TABLE public.admin_control_audit ADD CONSTRAINT admin_control_audit_action_check CHECK (action ~ '^[a-z][a-z_]{2,59}$');
COMMIT;
