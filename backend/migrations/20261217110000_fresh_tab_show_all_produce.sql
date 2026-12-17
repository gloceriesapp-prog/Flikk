-- Fresh tab: show every Fruits & Vegetables product that is on sale.
-- * Turn the five Fruits sections back on (all 15 fruits were placed in them
--   but the sections were off, so the Fruits choice showed nothing).
-- * Add the three vegetables no section listed, after the curated order:
--   Ambade and Dahi Mirchi to Everyday Vegetables, Curry leaves to Leafy
--   Greens. Every existing section, its order and its products are kept.
-- Applies only while the Fresh document is still at revision 36, so a later
-- admin save is never overwritten. The table triggers bump the revision and
-- record the audit history as for an admin save.
UPDATE public.home_content h SET content = jsonb_set(h.content, '{sections}', (
  SELECT jsonb_agg(CASE
    WHEN s->>'id' IN ('section-8ec5633d-2093-4e52-b4e5-77e2f20d57e7', 'section-25cecd0f-4247-40db-8785-68f53a3b79ef',
      'section-3b5252df-77d2-448e-86fd-549db569774d', 'section-45eb5beb-776a-4397-8318-03389b39c6d6',
      'section-ffb9c27f-9b9c-4ef1-8b54-fad54062c889')
      THEN jsonb_set(s, '{enabled}', 'true'::jsonb)
    WHEN s->>'id' = 'veg-everyday-vegetables'
      THEN jsonb_set(s, '{selection,productIds}', (s->'selection'->'productIds')
        || '["1bad8d34-75fb-4d70-b120-0c6ac9367af6", "298fd2d2-c672-40f0-b9a7-2a4dd1cb42e2"]'::jsonb)
    WHEN s->>'id' = 'veg-leafy-greens'
      THEN jsonb_set(s, '{selection,productIds}', (s->'selection'->'productIds')
        || '["7f1705ea-4e06-4fc0-a236-9b9b08f6dde7"]'::jsonb)
    ELSE s END ORDER BY n)
  FROM jsonb_array_elements(h.content->'sections') WITH ORDINALITY AS t(s, n)))
WHERE h.tab_key = 'fresh' AND h.revision = 36;
