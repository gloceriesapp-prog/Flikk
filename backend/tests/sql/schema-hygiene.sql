\set ON_ERROR_STOP on
DO $$ DECLARE bad text; BEGIN
 SELECT string_agg(p.oid::regprocedure::text, ', ') INTO bad FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='public' AND p.prokind='f'
    AND NOT EXISTS(SELECT 1 FROM unnest(coalesce(p.proconfig,'{}')) c WHERE c LIKE 'search_path=%')
    AND NOT EXISTS(SELECT 1 FROM pg_depend d WHERE d.objid=p.oid AND d.deptype='e');
 ASSERT bad IS NULL, 'Set a search_path on: '||bad;
 SELECT string_agg(conrelid::regclass::text||' '||conname, ', ') INTO bad FROM pg_constraint c
  WHERE c.contype='f' AND c.connamespace='public'::regnamespace
    AND NOT EXISTS(SELECT 1 FROM pg_index i WHERE i.indrelid=c.conrelid AND i.indpred IS NULL
      AND (i.indkey::int2[])[0:cardinality(c.conkey)-1] @> c.conkey);
 ASSERT bad IS NULL, 'Add an index for the foreign keys: '||bad;
END $$;
SELECT 'Schema hygiene passed' AS result;
