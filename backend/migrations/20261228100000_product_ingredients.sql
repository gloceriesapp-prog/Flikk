-- Ingredient list shown on the customer product page, typed by an admin from the
-- pack label. Null when the product has none.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS ingredients text;
ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_ingredients_length;
ALTER TABLE public.products ADD CONSTRAINT products_ingredients_length CHECK (
 ingredients IS NULL OR char_length(ingredients) <= 2000);
COMMIT;
