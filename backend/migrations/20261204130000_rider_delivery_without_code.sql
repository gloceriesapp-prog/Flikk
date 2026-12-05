-- Riders complete a delivery with one slide, no customer code (product
-- decision 2026-12-04: the rider app's Porter-style trip screen has no OTP
-- step). Same atomic completion as complete_verified_delivery (migration
-- 108) minus the code check: trip-wide lock, every leg out_for_delivery and
-- this rider's, all legs delivered together, the COD cash record. The
-- scope's delivery code is marked used so the customer stops seeing a live
-- code. complete_verified_delivery stays for older app builds.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.complete_rider_delivery(p_order uuid, p_rider uuid) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE o orders; scope uuid;
BEGIN
 SELECT coalesce(trip_id,id) INTO scope FROM orders WHERE id=p_order AND rider_id=p_rider;
 IF scope IS NULL THEN RETURN jsonb_build_object('accepted',false,'error','ORDER_NOT_FOUND'); END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(scope::text,790));
 PERFORM id FROM orders WHERE coalesce(trip_id,id)=scope ORDER BY id FOR UPDATE;
 SELECT * INTO o FROM orders WHERE id=p_order AND rider_id=p_rider;
 IF o.status='delivered' THEN RETURN jsonb_build_object('accepted',true,'replayed',true,'order',to_jsonb(o)); END IF;
 IF o.status<>'out_for_delivery' OR EXISTS(SELECT 1 FROM orders WHERE coalesce(trip_id,id)=scope
  AND status NOT IN('delivered','cancelled','failed') AND (rider_id IS DISTINCT FROM p_rider OR status<>'out_for_delivery')) THEN
  RETURN jsonb_build_object('accepted',false,'error','ORDER_CHANGED'); END IF;
 UPDATE orders SET status='delivered',delivered_at=now()
 WHERE coalesce(trip_id,id)=scope AND status='out_for_delivery';
 UPDATE delivery_codes SET consumed_at=now() WHERE scope_id=scope AND consumed_at IS NULL;
 SELECT * INTO o FROM orders WHERE id=p_order;
 -- Cash on delivery: the rider now holds the customer's cash for the whole
 -- order or trip. One row per scope; the unique indexes make a replay a no-op.
 IF o.payment_method='cod' THEN
  INSERT INTO rider_cash_collections(rider_id,order_id,trip_id,amount)
  VALUES(p_rider,CASE WHEN o.trip_id IS NULL THEN o.id END,o.trip_id,cod_cash_due(o.id)) ON CONFLICT DO NOTHING;
 END IF;
 RETURN jsonb_build_object('accepted',true,'replayed',false,'order',to_jsonb(o));
END $$;
REVOKE ALL ON FUNCTION public.complete_rider_delivery(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.complete_rider_delivery(uuid,uuid) TO service_role;

NOTIFY pgrst,'reload schema';
COMMIT;
