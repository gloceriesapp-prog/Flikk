-- Payments audit F8: bank account numbers of stores and riders are stored
-- encrypted. payout_bank_account_number keeps only a mask ("XXXXXX1234"), so
-- every reader that needs the last 4 (partner/rider screens, payee snapshots,
-- mark_payout_paid) works unchanged; the full number sits in
-- payout_bank_account_enc (pgcrypto, key in Supabase Vault, whose root key
-- lives outside the database, so dumps and backups don't reveal it).
-- Admin pay screens read it through payout_account_number(), service role
-- only, each read audited. Test databases without Vault use a private table.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.payout_account_key_fallback (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton), key text NOT NULL);
ALTER TABLE public.payout_account_key_fallback ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.payout_account_key_fallback FROM PUBLIC, anon, authenticated, service_role;

DO $$ BEGIN
  IF to_regclass('vault.secrets') IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'payout_account_key') THEN
      PERFORM vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
        'payout_account_key', 'Encrypts store and rider bank account numbers');
    END IF;
  ELSE
    INSERT INTO public.payout_account_key_fallback(key)
    VALUES (replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')) ON CONFLICT DO NOTHING;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.payout_account_key() RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE k text;
BEGIN
  IF to_regclass('vault.decrypted_secrets') IS NOT NULL THEN
    EXECUTE 'SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = $1' INTO k USING 'payout_account_key';
  ELSE
    SELECT key INTO k FROM payout_account_key_fallback;
  END IF;
  IF k IS NULL THEN RAISE EXCEPTION 'Payout account key missing'; END IF;
  RETURN k;
END $$;

ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS payout_bank_account_enc bytea;
ALTER TABLE public.riders ADD COLUMN IF NOT EXISTS payout_bank_account_enc bytea;

-- Raw digits in: encrypt, keep the mask. The mask itself may be written back
-- unchanged (a re-save); any other value is refused. Named zz_ so it runs
-- after *_reset_payout_verification, which must see the real change.
CREATE OR REPLACE FUNCTION public.protect_payout_account() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions, pg_temp AS $$
DECLARE n text := NEW.payout_bank_account_number;
BEGIN
  IF n IS NULL THEN
    NEW.payout_bank_account_enc := NULL;
  ELSIF n ~ '^[0-9]{6,20}$' THEN
    NEW.payout_bank_account_enc := pgp_sym_encrypt(n, payout_account_key());
    NEW.payout_bank_account_number := repeat('X', length(n) - 4) || right(n, 4);
  ELSIF TG_OP = 'UPDATE' AND n = OLD.payout_bank_account_number THEN
    NEW.payout_bank_account_enc := OLD.payout_bank_account_enc;
  ELSE
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Bank account number must be digits';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS zz_protect_payout_account ON public.stores;
CREATE TRIGGER zz_protect_payout_account BEFORE INSERT OR UPDATE OF payout_bank_account_number ON public.stores
  FOR EACH ROW EXECUTE FUNCTION public.protect_payout_account();
DROP TRIGGER IF EXISTS zz_protect_payout_account ON public.riders;
CREATE TRIGGER zz_protect_payout_account BEFORE INSERT OR UPDATE OF payout_bank_account_number ON public.riders
  FOR EACH ROW EXECUTE FUNCTION public.protect_payout_account();

-- Existing plain numbers (none in production on 2026-12-06): encrypt now.
UPDATE public.stores SET payout_bank_account_number = payout_bank_account_number
 WHERE payout_bank_account_number ~ '^[0-9]{6,20}$';
UPDATE public.riders SET payout_bank_account_number = payout_bank_account_number
 WHERE payout_bank_account_number ~ '^[0-9]{6,20}$';

ALTER TABLE public.admin_control_audit DROP CONSTRAINT IF EXISTS admin_control_audit_action_check;
ALTER TABLE public.admin_control_audit ADD CONSTRAINT admin_control_audit_action_check CHECK (action = ANY (ARRAY[
  'customer_profile_update','checkout_settings_update','notification_template_update','admin_push_send',
  'admin_push_retry','admin_fleet_push_send','payment_incident_resolved',
  'store_payout_recorded','store_ledger_adjustment','money_settings_update','payout_account_revealed']));

-- The full number for an admin about to pay. p_id = stores.id or riders.user_id.
CREATE OR REPLACE FUNCTION public.payout_account_number(p_kind text, p_id uuid, p_admin_email text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions, pg_temp AS $$
DECLARE enc bytea;
BEGIN
  IF p_admin_email IS NULL OR length(p_admin_email) < 3 THEN RAISE EXCEPTION 'Admin required'; END IF;
  IF p_kind = 'store' THEN SELECT payout_bank_account_enc INTO enc FROM stores WHERE id = p_id;
  ELSIF p_kind = 'rider' THEN SELECT payout_bank_account_enc INTO enc FROM riders WHERE user_id = p_id;
  ELSE RAISE EXCEPTION 'Invalid payee kind'; END IF;
  IF enc IS NULL THEN RETURN NULL; END IF;
  PERFORM record_admin_control('payout_account_revealed', p_id::text, jsonb_build_object('kind', p_kind), p_admin_email);
  RETURN pgp_sym_decrypt(enc, payout_account_key());
END $$;

REVOKE ALL ON FUNCTION public.payout_account_key(), public.protect_payout_account(),
  public.payout_account_number(text, uuid, text) FROM PUBLIC, anon, authenticated;
COMMIT;
