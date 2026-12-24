-- Meat tab: "Everyday Chicken" kept a sub-category filter copied from the fish
-- section (Fish, Prawns & Crab). A hand-picked list with a filter shows only
-- products matching both, so its four chicken products never appeared.
-- Clear the leftover filter; the hand-picked products and order are kept.
-- Applies only while the Meat document is still at revision 69.
UPDATE public.home_content h SET content = jsonb_set(h.content, '{sections}', (
  SELECT jsonb_agg(CASE WHEN s->>'id' = 'section-62066ca6-e672-4f75-ada2-821734f213f0'
    THEN jsonb_set(s, '{selection,categoryIds}', '[]'::jsonb) ELSE s END ORDER BY n)
  FROM jsonb_array_elements(h.content->'sections') WITH ORDINALITY AS t(s, n)))
WHERE h.tab_key = 'meat' AND h.revision = 69;
