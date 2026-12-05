-- Existing customers keep their current sign-in flow. Only future customer
-- inserts receive an onboarding row, atomically with account provisioning.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE public.customer_onboarding (
  user_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  age smallint CHECK (age BETWEEN 1 AND 120),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT customer_onboarding_completion_requires_age CHECK (completed_at IS NULL OR age IS NOT NULL)
);
ALTER TABLE public.customer_onboarding ENABLE ROW LEVEL SECURITY;
-- Account-owned API endpoints validate progress. Direct client writes cannot
-- bypass the name/age sequence or mark another customer's onboarding complete.
REVOKE ALL ON public.customer_onboarding FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.customer_onboarding TO service_role;

CREATE FUNCTION public.start_customer_profile_onboarding()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.role = 'customer' AND COALESCE(NEW.account_type, 'customer') = 'customer' THEN
    INSERT INTO public.customer_onboarding(user_id) VALUES (NEW.id)
      ON CONFLICT (user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.start_customer_profile_onboarding() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER start_customer_profile_onboarding
AFTER INSERT ON public.users FOR EACH ROW
EXECUTE FUNCTION public.start_customer_profile_onboarding();
COMMIT;
