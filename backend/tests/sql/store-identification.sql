-- Run only in the disposable database made by test-store-identification.py.
DO $$
DECLARE original text; allocated text; fixture uuid; duplicate_count integer;
BEGIN
  IF current_database() <> 'flikk_store_identification_tests' THEN
    RAISE EXCEPTION 'Disposable store-code database required';
  END IF;
  IF (SELECT count(*) FROM public.stores) <> 130
     OR (SELECT count(DISTINCT store_code) FROM public.stores) <> 130
     OR EXISTS (SELECT 1 FROM public.stores WHERE store_code IS NULL OR store_code !~ '^[A-Z]{2}-[1-9][0-9]{3}$') THEN
    RAISE EXCEPTION 'Backfill/concurrent allocation failed';
  END IF;
  SELECT id,store_code INTO STRICT fixture,original FROM public.stores WHERE name='Legacy test A';
  UPDATE public.stores SET name='Renamed test',store_code=original WHERE id=fixture;
  IF (SELECT store_code FROM public.stores WHERE id=fixture) <> original THEN
    RAISE EXCEPTION 'Rename changed code';
  END IF;
  BEGIN
    UPDATE public.stores SET store_code='ZZ-9999' WHERE id=fixture;
    RAISE EXCEPTION 'Code update was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE public.stores SET store_code=NULL WHERE id=fixture;
    RAISE EXCEPTION 'Code clearing was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO public.stores(name,store_code) VALUES ('Spoofed test',original);
    RAISE EXCEPTION 'Caller-supplied code was accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  DELETE FROM public.stores WHERE id=fixture;
  INSERT INTO public.stores(name) VALUES ('Replacement test') RETURNING store_code INTO allocated;
  IF allocated=original THEN RAISE EXCEPTION 'Deleted code was reused'; END IF;
  IF has_sequence_privilege('anon','public.store_identification_code_seq','USAGE')
     OR has_sequence_privilege('authenticated','public.store_identification_code_seq','UPDATE')
     OR has_sequence_privilege('service_role','public.store_identification_code_seq','UPDATE')
     OR has_function_privilege('anon','public.next_store_identification_code()','EXECUTE')
     OR has_function_privilege('authenticated','public.next_store_identification_code()','EXECUTE')
     OR has_function_privilege('service_role','public.next_store_identification_code()','EXECUTE')
     OR has_function_privilege('authenticated','public.store_identification_code_for_counter(bigint)','EXECUTE') THEN
    RAISE EXCEPTION 'Allocator is exposed';
  END IF;
  SELECT count(*) INTO duplicate_count FROM pg_constraint
    WHERE conrelid='public.stores'::regclass AND contype='u' AND conname='stores_store_code_unique';
  IF duplicate_count <> 1 THEN RAISE EXCEPTION 'Unique constraint missing'; END IF;

  IF public.store_identification_code_for_counter(1)<>'AD-4827'
     OR public.store_identification_code_for_counter(2)<>'AP-1556'
     OR public.store_identification_code_for_counter(3)<>'BA-7285' THEN
    RAISE EXCEPTION 'Mixed allocation order changed';
  END IF;
  IF (SELECT count(DISTINCT public.store_identification_code_for_counter(n)) FROM generate_series(1,10000) n) <> 10000
     OR EXISTS (SELECT 1 FROM generate_series(1,10000) n WHERE public.store_identification_code_for_counter(n) !~ '^[A-Z]{2}-[1-9][0-9]{3}$') THEN
    RAISE EXCEPTION 'Mixed code uniqueness/format failed';
  END IF;
  PERFORM setval('public.store_identification_code_seq',6083999,true);
  IF public.next_store_identification_code()<>public.store_identification_code_for_counter(6084000) THEN
    RAISE EXCEPTION 'Final code failed';
  END IF;
  BEGIN
    PERFORM public.next_store_identification_code();
    RAISE EXCEPTION 'Exhausted sequence recycled';
  EXCEPTION WHEN sequence_generator_limit_exceeded THEN NULL;
  END;
END;
$$;
