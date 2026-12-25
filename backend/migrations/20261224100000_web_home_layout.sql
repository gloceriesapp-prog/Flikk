-- Website home page layout (sections and order for laptop and phone), edited
-- on admin's "Website home" page. Lives on the app_content singleton, which is
-- already server-only (RLS on, no policies, revoked from client roles).
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

ALTER TABLE public.app_content
  ADD COLUMN IF NOT EXISTS web_home jsonb NULL
  CHECK (web_home IS NULL OR (jsonb_typeof(web_home) = 'object' AND pg_column_size(web_home) < 65536));

COMMIT;
