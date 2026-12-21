-- Customer setup is one page: required name, optional email, no age.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
ALTER TABLE public.customer_onboarding DROP CONSTRAINT IF EXISTS customer_onboarding_completion_requires_age;
-- Retain historical ages; never invent one or rewrite completed accounts.
CREATE FUNCTION public.complete_customer_profile_onboarding(
  p_customer uuid, p_name text, p_email text DEFAULT NULL, p_set_email boolean DEFAULT false
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE profile customer_onboarding;
BEGIN
  PERFORM 1 FROM users WHERE id=p_customer AND role='customer'
    AND coalesce(account_type,'customer')='customer' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Customer required'; END IF;
  SELECT * INTO profile FROM customer_onboarding WHERE user_id=p_customer FOR UPDATE;
  IF NOT FOUND OR profile.completed_at IS NOT NULL THEN RETURN; END IF;
  IF nullif(btrim(p_name),'') IS NULL OR length(btrim(p_name))>100
    OR p_name ~ '[[:cntrl:]]' THEN RAISE EXCEPTION 'Invalid name'; END IF;
  IF p_set_email AND nullif(btrim(p_email),'') IS NOT NULL
    AND (length(btrim(p_email))>254 OR btrim(p_email) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') THEN
    RAISE EXCEPTION 'Invalid email';
  END IF;
  UPDATE users SET name=btrim(p_name),email=CASE WHEN p_set_email THEN nullif(btrim(p_email),'') ELSE email END
    WHERE id=p_customer;
  UPDATE customer_onboarding SET completed_at=now() WHERE user_id=p_customer;
END;
$$;
REVOKE ALL ON FUNCTION public.complete_customer_profile_onboarding(uuid,text,text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.complete_customer_profile_onboarding(uuid,text,text,boolean) TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
