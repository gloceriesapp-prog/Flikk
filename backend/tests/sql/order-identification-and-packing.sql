DO $$ BEGIN IF current_database()<>'flikk_order_identification_tests' THEN RAISE EXCEPTION 'Disposable fixture only'; END IF; END $$;
DO $$
DECLARE n bigint; target_order uuid; veg uuid:=gen_random_uuid(); meat uuid:=gen_random_uuid(); unknown uuid:=gen_random_uuid(); code text;
BEGIN
 IF public.order_identification_code_for(1)<>'AD-48271-6394' THEN RAISE EXCEPTION 'Initial format'; END IF;
 SELECT count(DISTINCT public.order_identification_code_for(i)) INTO n FROM generate_series(1,100000) i;
 IF n<>100000 THEN RAISE EXCEPTION 'Allocator collision'; END IF;
 IF EXISTS(SELECT 1 FROM generate_series(1,10000) i WHERE public.order_identification_code_for(i) !~ '^[A-Z]{2}-[1-9][0-9]{4}-[1-9][0-9]{3}$') THEN RAISE EXCEPTION 'Format mismatch'; END IF;
 IF public.order_identification_code_for(547560000000) !~ '^[A-Z]{2}-[1-9][0-9]{4}-[1-9][0-9]{3}$' THEN RAISE EXCEPTION 'Boundary format'; END IF;
 FOREACH n IN ARRAY ARRAY[0::bigint,-1,547560000001] LOOP
  BEGIN PERFORM public.order_identification_code_for(n); RAISE EXCEPTION 'Invalid allocation allowed';
  EXCEPTION WHEN SQLSTATE '22003' THEN NULL; END;
 END LOOP;
 BEGIN PERFORM public.order_identification_code_for(NULL); RAISE EXCEPTION 'Null allocation allowed';
 EXCEPTION WHEN SQLSTATE '22003' THEN NULL; END;
 IF has_sequence_privilege('authenticated','public.order_identification_seq','USAGE') OR
    has_function_privilege('anon','public.order_identification_code_for(bigint)','EXECUTE') THEN RAISE EXCEPTION 'Client allocator grant'; END IF;
 INSERT INTO public.products VALUES(veg,true),(meat,false),(unknown,NULL);
 INSERT INTO public.orders(status,packing_reminder_minutes) VALUES('placed',35) RETURNING orders.id,order_number INTO target_order,code;
 IF code !~ '^[A-Z]{2}-[1-9][0-9]{4}-[1-9][0-9]{3}$' OR (SELECT packing_reminder_minutes IS NOT NULL FROM public.orders WHERE orders.id=target_order) THEN RAISE EXCEPTION 'Pending default/snapshot'; END IF;
 INSERT INTO public.order_items VALUES(target_order,veg),(target_order,meat);
 UPDATE public.orders SET accepted_at=now() WHERE orders.id=target_order;
 IF (SELECT packing_reminder_minutes FROM public.orders WHERE orders.id=target_order)<>35 THEN RAISE EXCEPTION 'Mixed non-veg duration'; END IF;
 UPDATE public.products SET is_veg=true WHERE products.id=meat;
 UPDATE public.orders SET status='packed' WHERE orders.id=target_order;
 IF (SELECT packing_reminder_minutes FROM public.orders WHERE orders.id=target_order)<>35 THEN RAISE EXCEPTION 'Snapshot changed with catalogue'; END IF;
 BEGIN UPDATE public.orders SET packing_reminder_minutes=5 WHERE orders.id=target_order; RAISE EXCEPTION 'Snapshot mutable';
 EXCEPTION WHEN check_violation THEN NULL; END;
 INSERT INTO public.orders(status) VALUES('placed') RETURNING orders.id INTO target_order;
 INSERT INTO public.order_items VALUES(target_order,unknown),(target_order,veg);
 UPDATE public.orders SET accepted_at=now() WHERE orders.id=target_order;
 IF (SELECT packing_reminder_minutes FROM public.orders WHERE orders.id=target_order)<>5 THEN RAISE EXCEPTION 'Unknown/veg duration'; END IF;
 INSERT INTO public.orders(status,accepted_at) VALUES('placed',now()) RETURNING orders.id INTO target_order;
 IF (SELECT packing_reminder_minutes FROM public.orders WHERE orders.id=target_order) IS NOT NULL THEN RAISE EXCEPTION 'Preaccepted import guessed classification'; END IF;
 -- Direct packing by an older client first stamps accepted_at, then snapshot.
 UPDATE public.products SET is_veg=false WHERE products.id=meat;
 INSERT INTO public.orders(status) VALUES('placed') RETURNING orders.id INTO target_order;
 INSERT INTO public.order_items VALUES(target_order,meat);
 UPDATE public.orders SET status='packed' WHERE orders.id=target_order;
 IF NOT EXISTS(SELECT 1 FROM public.orders WHERE orders.id=target_order AND accepted_at IS NOT NULL AND packing_reminder_minutes=35) THEN RAISE EXCEPTION 'Older client trigger ordering'; END IF;
 IF (SELECT packing_reminder_minutes FROM public.orders WHERE order_number='GLO-1234-5678') IS NOT NULL THEN RAISE EXCEPTION 'Historical snapshot backfill'; END IF;
 BEGIN INSERT INTO public.orders(order_number) VALUES('GLO-1234-5678'); RAISE EXCEPTION 'Duplicate ID allowed';
 EXCEPTION WHEN unique_violation THEN NULL; END;
END $$;
