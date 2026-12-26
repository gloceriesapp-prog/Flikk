-- A second admin sign-in lane for a browser that has signed in before
-- (apps/admin/src/lib/adminOtp.ts). There is one admin, so anyone could use up
-- the public lane's sends and guesses and lock the founder out. A trusted
-- browser now has its own code and guess budget. Same shape and rules as
-- admin_otp_challenges; service role only.
BEGIN;
SET LOCAL lock_timeout='5s';

CREATE TABLE public.admin_otp_trusted_challenges (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  code_hash text NOT NULL CHECK (length(code_hash) = 64),
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.admin_otp_trusted_challenges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_otp_trusted_challenges FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_otp_trusted_challenges TO service_role;

CREATE FUNCTION public.claim_admin_otp_trusted_attempt(p_user uuid, p_max integer)
RETURNS TABLE (code_hash text, expires_at timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  UPDATE admin_otp_trusted_challenges SET attempts = attempts + 1
   WHERE user_id = p_user AND attempts < p_max
  RETURNING admin_otp_trusted_challenges.code_hash, admin_otp_trusted_challenges.expires_at;
$$;
REVOKE ALL ON FUNCTION public.claim_admin_otp_trusted_attempt(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_admin_otp_trusted_attempt(uuid, integer) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
