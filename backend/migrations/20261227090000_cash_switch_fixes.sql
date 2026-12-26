-- Switching an unpaid online checkout to cash (POST /payments/abandon) changes
-- only payment_method. Neither trigger below listed that column, so the order
-- was never stamped visible, the shop could not accept it and no alert was
-- queued.
--
-- Separately, a late online payment on such an order is refunded in full. That
-- refund marked the order 'completed' and took the shop's earning back, although
-- the customer had paid the order itself in cash.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';

DROP TRIGGER IF EXISTS orders_store_visible_at ON public.orders;
CREATE TRIGGER orders_store_visible_at BEFORE INSERT OR UPDATE OF status,provider_payment_id,payment_method ON public.orders
 FOR EACH ROW EXECUTE FUNCTION public.stamp_store_visible_at();

DROP TRIGGER IF EXISTS merchant_order_push_enqueue ON public.orders;
CREATE TRIGGER merchant_order_push_enqueue AFTER INSERT OR UPDATE OF status,provider_payment_id,store_visible_at,payment_method ON public.orders
 FOR EACH ROW EXECUTE FUNCTION public.enqueue_merchant_order_push();

-- 20261205100000 plus the cash check on the reversal.
CREATE OR REPLACE FUNCTION public.orders_store_money() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE earned bigint;
BEGIN
  IF NEW.status = 'delivered' AND OLD.status IS DISTINCT FROM 'delivered' THEN
    PERFORM post_order_earning(NEW.id);
  END IF;
  -- A refund completed after an earning takes it back in full; the shortfall,
  -- if the store was already paid, comes off its next payout. A cash order is
  -- only ever refunded a duplicate online payment, so its earning stands.
  IF NEW.refund_status = 'completed' AND OLD.refund_status IS DISTINCT FROM 'completed' AND NEW.payment_method <> 'cod' THEN
    SELECT amount_paise INTO earned FROM store_ledger_entries WHERE order_id = NEW.id AND type = 'ORDER_EARNING';
    IF FOUND THEN
      INSERT INTO store_ledger_entries(store_id, order_id, type, amount_paise, payable_at, created_by, reference, idempotency_key, notes)
      VALUES (NEW.store_id, NEW.id, 'REFUND_REVERSAL', -earned, now(), 'system', NEW.order_number, 'refund:' || NEW.id, 'Customer refunded after delivery')
      ON CONFLICT (idempotency_key) DO NOTHING;
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.orders_store_money() FROM PUBLIC, anon, authenticated;

COMMIT;
