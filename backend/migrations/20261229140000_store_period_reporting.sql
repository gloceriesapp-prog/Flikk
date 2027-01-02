-- Read-only Partner payout reporting. Balance remains all-time unpaid ledger
-- money; sales and paid-out figures use the selected India calendar period.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE INDEX IF NOT EXISTS store_payouts_store_paid_at
  ON public.store_payouts(store_id, paid_at);

CREATE FUNCTION public.store_money_period_summary(
  p_store uuid, p_period text, p_now timestamptz DEFAULT now()
) RETURNS TABLE (
  balance_paise bigint, sales_paise bigint, paid_paise bigint,
  order_count bigint, period_start timestamptz, period_end timestamptz
)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = '' AS $$
DECLARE start_at timestamptz;
BEGIN
  IF p_store IS NULL OR p_now IS NULL OR p_period IS NULL
     OR p_period NOT IN ('today','week','month','all') THEN
    RAISE EXCEPTION 'Choose a valid earnings period.' USING ERRCODE = '22023';
  END IF;
  start_at := CASE p_period
    WHEN 'today' THEN date_trunc('day', p_now AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata'
    WHEN 'week' THEN date_trunc('week', p_now AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata'
    WHEN 'month' THEN date_trunc('month', p_now AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata'
    ELSE NULL END;

  RETURN QUERY
  WITH sales AS (
    -- Frozen store prices of delivered orders, before fees/taxes/refunds.
    -- Never sum payout pages: pagination cannot change these totals.
    SELECT coalesce(sum(l.gross_paise),0)::bigint AS amount,
      count(DISTINCT o.id)::bigint AS orders
    FROM public.orders o JOIN public.order_line_money l ON l.order_id=o.id
    WHERE o.store_id=p_store AND l.store_id=p_store AND o.status='delivered'
      AND o.delivered_at < p_now AND (start_at IS NULL OR o.delivered_at >= start_at)
  ), paid AS (
    SELECT coalesce(sum(p.amount_paise),0)::bigint AS amount
    FROM public.store_payouts p WHERE p.store_id=p_store
      AND p.paid_at < p_now AND (start_at IS NULL OR p.paid_at >= start_at)
  )
  SELECT coalesce((SELECT s.balance_paise FROM public.store_money_summary(p_store) s),0)::bigint,
    sales.amount, paid.amount, sales.orders, start_at, p_now FROM sales CROSS JOIN paid;
END;
$$;
REVOKE ALL ON FUNCTION public.store_money_period_summary(uuid,text,timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.store_money_period_summary(uuid,text,timestamptz) TO service_role;
COMMENT ON FUNCTION public.store_money_period_summary(uuid,text,timestamptz) IS
  'Read-only server reporting: unchanged unpaid balance, gross delivered sales and recorded payouts in an IST period. No transfers.';
NOTIFY pgrst, 'reload schema';
COMMIT;
