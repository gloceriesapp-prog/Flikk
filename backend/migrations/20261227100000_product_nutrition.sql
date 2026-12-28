-- Nutrition table shown on the customer product page, typed by an admin from the
-- pack label: {"basis": "Per 100 g", "rows": [{"label": "Energy", "value": "23 kcal"}]}.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS nutrition jsonb;
ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_nutrition_shape;
ALTER TABLE public.products ADD CONSTRAINT products_nutrition_shape CHECK (
 nutrition IS NULL OR coalesce(jsonb_typeof(nutrition) = 'object' AND jsonb_typeof(nutrition -> 'basis') = 'string'
  AND jsonb_typeof(nutrition -> 'rows') = 'array' AND pg_column_size(nutrition) <= 8192, false));
COMMIT;
