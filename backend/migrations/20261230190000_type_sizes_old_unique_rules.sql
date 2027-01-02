-- A type (cut, flavour) keeps its own sizes in product_variants, beside the
-- product's sizes. A database whose product_variants predates the migrations
-- may still have a "unique per product" rule that forbids that. Every such rule
-- is narrowed to the product's own sizes (option_id IS NULL). Does nothing
-- where there is none. The last statement lists the rules that are left.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $$
DECLARE rule record; columns text; predicate text;
BEGIN
  FOR rule IN
    SELECT i.indexrelid, i.indrelid, c.relname AS name, con.conname AS constraint_name,
           pg_get_expr(i.indpred, i.indrelid) AS predicate
    FROM pg_index i
    JOIN pg_class c ON c.oid = i.indexrelid
    LEFT JOIN pg_constraint con ON con.conindid = i.indexrelid AND con.conrelid = i.indrelid
    WHERE i.indrelid = 'public.product_variants'::regclass AND i.indisunique AND NOT i.indisprimary
      AND pg_get_indexdef(i.indexrelid) NOT ILIKE '%option_id%'
  LOOP
    SELECT string_agg(pg_get_indexdef(rule.indexrelid, n, true), ', ' ORDER BY n) INTO columns
    FROM generate_series(1, (SELECT indnkeyatts FROM pg_index WHERE indexrelid = rule.indexrelid)) n;
    predicate := CASE WHEN rule.predicate IS NULL THEN 'option_id IS NULL' ELSE '(' || rule.predicate || ') AND option_id IS NULL' END;
    IF rule.constraint_name IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.product_variants DROP CONSTRAINT %I', rule.constraint_name);
    ELSE
      EXECUTE format('DROP INDEX public.%I', rule.name);
    END IF;
    EXECUTE format('CREATE UNIQUE INDEX %I ON public.product_variants (%s) WHERE %s', rule.name, columns, predicate);
    RAISE NOTICE 'Narrowed % to the product''s own sizes', rule.name;
  END LOOP;
END $$;

COMMIT;

SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'product_variants' ORDER BY 1;
