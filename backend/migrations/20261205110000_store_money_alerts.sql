-- Store money reconciliation (payments audit 2026-12-05, B8), read by the
-- stuckStateAlerts worker every few minutes and turned into metrics + loud
-- logs. Counts only; nothing is changed.
--   overdue_payouts       stores with payable money past their due time
--                         (close + payout_due_minutes_after_close)
--   negative_balances     stores that owe money back (refund after payout)
--   unearned_deliveries   delivered more than 10 minutes ago, since the ledger
--                         started, with no earning (unpriceable order lines)
--   earning_mismatches    earnings that differ from their frozen line money
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.store_money_alerts() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH s AS (SELECT * FROM store_money_summary(NULL)),
  started AS (SELECT min(created_at) at FROM money_settings)
  SELECT jsonb_build_object(
    'overdue_payouts', (SELECT count(*) FROM s WHERE payable_paise > 0 AND due_by < now()),
    'overdue_paise', (SELECT coalesce(sum(payable_paise), 0) FROM s WHERE payable_paise > 0 AND due_by < now()),
    'negative_balances', (SELECT count(*) FROM s WHERE balance_paise < 0),
    'unearned_deliveries', (SELECT count(*) FROM orders o, started
      WHERE o.status = 'delivered' AND o.store_id IS NOT NULL AND o.delivered_at > started.at
        AND o.delivered_at < now() - interval '10 minutes'
        AND NOT EXISTS (SELECT 1 FROM store_ledger_entries e WHERE e.order_id = o.id AND e.type = 'ORDER_EARNING')),
    'earning_mismatches', (SELECT count(*) FROM store_ledger_entries e
      WHERE e.type = 'ORDER_EARNING'
        AND e.amount_paise <> (SELECT coalesce(sum(net_paise), 0) FROM order_line_money l WHERE l.order_id = e.order_id))
  );
$$;
REVOKE ALL ON FUNCTION public.store_money_alerts() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.store_money_alerts() TO service_role;
COMMIT;
