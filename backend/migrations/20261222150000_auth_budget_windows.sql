BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
-- Auth limits gain hour/day windows (e.g. 5 OTP SMS per number per hour,
-- 10 per day) next to the existing per-minute ones. Each bucket may carry
-- "window": 'minute' (default, unchanged behaviour) | 'hour' | 'day'.
-- Day/hour boundaries follow India time. Same signature, so existing grants
-- and callers keep working. Returns seconds until the longest denied window
-- reopens, or 0 when allowed.
CREATE OR REPLACE FUNCTION public.claim_auth_budget(p_buckets jsonb) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE b jsonb; used integer; unit text; win timestamptz; win_end timestamptz; wait integer:=0;
 now_ts timestamptz:=clock_timestamp();
BEGIN
 IF jsonb_typeof(p_buckets)<>'array' OR jsonb_array_length(p_buckets) NOT BETWEEN 1 AND 8 THEN RAISE EXCEPTION 'Invalid auth budget'; END IF;
 -- Deterministic ordering prevents cross-bucket deadlocks.
 FOR b IN SELECT value FROM jsonb_array_elements(p_buckets) ORDER BY value->>'key' LOOP
  unit:=coalesce(b->>'window','minute');
  IF length(b->>'key')<>64 OR (b->>'limit')::integer NOT BETWEEN 1 AND 5000 OR unit NOT IN('minute','hour','day') THEN RAISE EXCEPTION 'Invalid auth bucket'; END IF;
  win:=date_trunc(unit,now_ts AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata';
  win_end:=win+('1 '||unit)::interval;
  INSERT INTO auth_abuse_windows(bucket,window_at,hits) VALUES(b->>'key',win,1)
  ON CONFLICT(bucket,window_at) DO UPDATE SET hits=auth_abuse_windows.hits+1 RETURNING hits INTO used;
  IF used>(b->>'limit')::integer THEN
   wait:=greatest(wait,1,ceil(extract(epoch FROM win_end-now_ts))::integer);
  END IF;
 END LOOP;
 RETURN wait;
END $$;
-- Day windows must outlive the day they count: prune after two days.
CREATE OR REPLACE FUNCTION public.prune_auth_budgets() RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE removed integer;
BEGIN
 WITH due AS(SELECT bucket,window_at FROM auth_abuse_windows WHERE window_at<now()-interval '2 days' ORDER BY window_at LIMIT 1000 FOR UPDATE SKIP LOCKED)
 DELETE FROM auth_abuse_windows w USING due d WHERE w.bucket=d.bucket AND w.window_at=d.window_at;
 GET DIAGNOSTICS removed=ROW_COUNT; RETURN removed;
END $$;
REVOKE ALL ON FUNCTION claim_auth_budget(jsonb),prune_auth_budgets() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION claim_auth_budget(jsonb),prune_auth_budgets() TO service_role;
COMMIT;
