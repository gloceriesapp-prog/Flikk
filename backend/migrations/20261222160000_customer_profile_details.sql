-- Restore customer birthdate & add optional gender on public.users so the
-- Profile editor's Email, First/Last Name, Birthdate, and Gender fields are
-- stored durably in Supabase. Email already exists (038_onboarding_v2_fields).
-- Strictly additive & idempotent; complete_customer_deletion also clears them.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS birthday date,
  ADD COLUMN IF NOT EXISTS gender text;

ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_gender_check;
ALTER TABLE public.users ADD CONSTRAINT users_gender_check
  CHECK (gender IS NULL OR gender IN ('Female', 'Male', 'Non-binary', 'Prefer not to say'));

ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_birthday_check;
ALTER TABLE public.users ADD CONSTRAINT users_birthday_check
  CHECK (birthday IS NULL OR (birthday >= DATE '1900-01-01' AND birthday <= CURRENT_DATE));

-- Keep account deletion thorough: wipe email, birthday, and gender too.
CREATE OR REPLACE FUNCTION public.complete_customer_deletion(p_id uuid, p_actor uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE r customer_deletion_requests; customer uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_actor AND role = 'admin') THEN
    RAISE EXCEPTION 'Admin required';
  END IF;
  SELECT customer_id INTO customer FROM customer_deletion_requests WHERE id = p_id;
  PERFORM 1 FROM public.users WHERE id = customer FOR UPDATE;
  SELECT * INTO r FROM customer_deletion_requests WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request unavailable'; END IF;
  IF r.status = 'completed' THEN RETURN; END IF;
  IF r.status <> 'approved' OR NOT EXISTS (
    SELECT 1 FROM auth.users WHERE id = r.customer_id AND deleted_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Disable the verified auth identity before completion';
  END IF;

  UPDATE public.users
    SET phone = 'deleted:' || id::text,
        name = null,
        email = null,
        birthday = null,
        gender = null,
        expo_push_token = null,
        deletion_completed_at = now()
    WHERE id = r.customer_id;

  DELETE FROM customer_push_devices WHERE customer_id = r.customer_id;
  DELETE FROM wishlist_items WHERE customer_id = r.customer_id;
  UPDATE addresses a SET deleted_at = coalesce(deleted_at, now()), is_default = false WHERE user_id = r.customer_id;
  UPDATE addresses a
    SET line1 = 'Address removed', landmark = null, recipient_name = 'Deleted customer',
        recipient_phone = null, delivery_instructions = null, latitude = null, longitude = null
    WHERE user_id = r.customer_id
      AND NOT EXISTS (SELECT 1 FROM orders WHERE address_id = a.id)
      AND NOT EXISTS (SELECT 1 FROM trips WHERE address_id = a.id);
  UPDATE customer_deletion_requests SET status = 'completed', completed_at = now() WHERE id = r.id;
END $$;

REVOKE ALL ON FUNCTION public.complete_customer_deletion(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_customer_deletion(uuid, uuid) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
