-- Feature flags / kill switches (docs/runbooks). One place to pause a feature
-- without a release: new orders, the welcome offer, affiliates, festival
-- content, cash on delivery and online payment.
--
-- They live on platform_settings next to the existing payment switches
-- (migration 117), which are reused, not copied. Every new switch defaults to
-- on, so applying this migration changes nothing. A switch only ever closes a
-- feature: the welcome offer still needs WELCOME_DELIVERY_ENABLED and its own
-- admin setting, and online payment still needs the Razorpay keys.
BEGIN;

ALTER TABLE public.platform_settings
  ADD COLUMN IF NOT EXISTS checkout_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS welcome_offer_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS affiliates_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS festival_enabled boolean NOT NULL DEFAULT true;

ALTER TABLE public.admin_control_audit DROP CONSTRAINT IF EXISTS admin_control_audit_action_check;
ALTER TABLE public.admin_control_audit ADD CONSTRAINT admin_control_audit_action_check CHECK (action = ANY (ARRAY[
  'customer_profile_update','checkout_settings_update','notification_template_update','admin_push_send',
  'admin_push_retry','admin_fleet_push_send','payment_incident_resolved',
  'store_payout_recorded','store_ledger_adjustment','money_settings_update','payout_account_revealed',
  'feature_flag_update']));

-- One flag at a time, always with a reason. p_flag is matched against a fixed
-- list, so no column name ever comes from the caller.
CREATE OR REPLACE FUNCTION public.admin_set_feature_flag(p_flag text, p_enabled boolean, p_reason text, p_admin_email text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE s platform_settings; was boolean; reason text := btrim(coalesce(p_reason, ''));
BEGIN
  IF p_enabled IS NULL THEN RAISE EXCEPTION USING ERRCODE = 'P0422', MESSAGE = 'Say whether the flag is on or off'; END IF;
  IF length(reason) < 8 OR length(reason) > 300 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0422', MESSAGE = 'Give a reason of 8 to 300 characters'; END IF;
  SELECT * INTO s FROM platform_settings ORDER BY id LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'P0404', MESSAGE = 'Platform settings row missing'; END IF;
  was := CASE p_flag
    WHEN 'checkout' THEN s.checkout_enabled
    WHEN 'welcome_offer' THEN s.welcome_offer_enabled
    WHEN 'affiliates' THEN s.affiliates_enabled
    WHEN 'festival' THEN s.festival_enabled
    WHEN 'cod' THEN s.cod_enabled
    WHEN 'online_payments' THEN s.online_payments_enabled
  END;
  IF was IS NULL THEN RAISE EXCEPTION USING ERRCODE = 'P0422', MESSAGE = 'Unknown feature flag'; END IF;
  IF was = p_enabled THEN RETURN jsonb_build_object('flag', p_flag, 'enabled', p_enabled, 'changed', false); END IF;
  IF NOT p_enabled AND ((p_flag = 'cod' AND NOT s.online_payments_enabled) OR (p_flag = 'online_payments' AND NOT s.cod_enabled)) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0422', MESSAGE = 'Keep at least one payment method on. To stop all orders, switch checkout off'; END IF;
  UPDATE platform_settings SET
    checkout_enabled = CASE WHEN p_flag = 'checkout' THEN p_enabled ELSE checkout_enabled END,
    welcome_offer_enabled = CASE WHEN p_flag = 'welcome_offer' THEN p_enabled ELSE welcome_offer_enabled END,
    affiliates_enabled = CASE WHEN p_flag = 'affiliates' THEN p_enabled ELSE affiliates_enabled END,
    festival_enabled = CASE WHEN p_flag = 'festival' THEN p_enabled ELSE festival_enabled END,
    cod_enabled = CASE WHEN p_flag = 'cod' THEN p_enabled ELSE cod_enabled END,
    online_payments_enabled = CASE WHEN p_flag = 'online_payments' THEN p_enabled ELSE online_payments_enabled END,
    updated_at = now()
  WHERE id = s.id;
  PERFORM record_admin_control('feature_flag_update', p_flag,
    jsonb_build_object('from', was, 'to', p_enabled, 'reason', reason), p_admin_email);
  RETURN jsonb_build_object('flag', p_flag, 'enabled', p_enabled, 'changed', true);
END $$;
REVOKE ALL ON FUNCTION public.admin_set_feature_flag(text, boolean, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_feature_flag(text, boolean, text, text) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
