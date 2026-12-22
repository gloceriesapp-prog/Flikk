-- Offline UI, published catalogue translations and phone-account language preferences.
-- Prepared migration only: no live data is changed by editing this file.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL search_path=public,extensions;
CREATE TABLE public.customer_language_preferences (
 customer_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
 locale text NOT NULL DEFAULT 'en' CHECK(locale IN('en','kn','tcy','hi')),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE FUNCTION public.localization_fields_valid(p_entity text,p_value jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE allowed text[]; k text; v jsonb;
BEGIN
 allowed:=CASE p_entity WHEN 'product' THEN ARRAY['name','description'] WHEN 'product_option' THEN ARRAY['name']
 WHEN 'category' THEN ARRAY['name'] WHEN 'section' THEN ARRAY['title','subtitle','buttonText']
 WHEN 'home_content' THEN ARRAY['title','subtitle','buttonText','description','origin'] WHEN 'ui' THEN ARRAY['message'] WHEN 'notification' THEN ARRAY['title','body'] END;
 IF allowed IS NULL OR jsonb_typeof(p_value)<>'object' OR p_value='{}'::jsonb THEN RETURN false; END IF;
 FOR k,v IN SELECT * FROM jsonb_each(p_value) LOOP
  IF NOT k=ANY(allowed) OR jsonb_typeof(v)<>'string' OR length(p_value->>k)>10000 THEN RETURN false; END IF;
 END LOOP;
 RETURN true;
END $$;
CREATE TABLE public.localization_translations (
 entity text NOT NULL CHECK(entity IN('product','category','section','product_option','ui','notification','home_content')),
 entity_id text NOT NULL CHECK(entity_id ~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,199}$'),
 locale text NOT NULL CHECK(locale IN('kn','tcy','hi')),
 source jsonb NOT NULL, translated jsonb NOT NULL,
 synonyms jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(synonyms)='array' AND jsonb_array_length(synonyms)<=30),
 status text NOT NULL DEFAULT 'draft' CHECK(status IN('draft','published')),
 native_reviewed boolean NOT NULL DEFAULT false, reviewed_by text,
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0), updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(entity,entity_id,locale),
 CHECK(localization_fields_valid(entity,source) AND localization_fields_valid(entity,translated)),
 CHECK(locale<>'tcy' OR status<>'published' OR (native_reviewed AND reviewed_by IS NOT NULL))
);
CREATE INDEX localization_published_locale ON public.localization_translations(locale,entity,entity_id) WHERE status='published';
CREATE TABLE public.localization_search_terms (
 product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
 locale text NOT NULL CHECK(locale IN('kn','tcy','hi')), term text NOT NULL CHECK(length(term) BETWEEN 2 AND 100),
 source_name text NOT NULL, PRIMARY KEY(product_id,locale,term)
);
CREATE INDEX localization_search_trgm ON public.localization_search_terms USING gin(term gin_trgm_ops);
CREATE TABLE public.localization_dictionary (
 term text PRIMARY KEY CHECK(length(term) BETWEEN 2 AND 100),
 canonical text NOT NULL CHECK(length(canonical) BETWEEN 2 AND 100),
 locale text NOT NULL CHECK(locale IN('en','kn','tcy','hi')),
 native_reviewed boolean NOT NULL DEFAULT false, updated_by text NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now(), CHECK(locale<>'tcy' OR native_reviewed)
);
-- These spellings and their equivalence were explicitly supplied by the owner.
INSERT INTO public.localization_dictionary(term,canonical,locale,updated_by) VALUES
 ('bangude','mackerel','en','owner-provided seed'),('ಬಂಗುಡೆ','mackerel','kn','owner-provided seed');
CREATE TABLE public.localization_audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,actor text NOT NULL,action text NOT NULL,
 detail jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE FUNCTION public.save_localization_batch(p_actor text,p_records jsonb) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r jsonb; saved localization_translations; expected integer; total integer:=0; term text; source_name text;
BEGIN
 IF p_actor IS NULL OR length(p_actor)<3 OR jsonb_typeof(p_records)<>'array' OR jsonb_array_length(p_records) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Invalid localization batch'; END IF;
 FOR r IN SELECT * FROM jsonb_array_elements(p_records) LOOP
  expected:=coalesce((r->>'expectedRevision')::integer,0);
  INSERT INTO localization_translations(entity,entity_id,locale,source,translated,synonyms,status,native_reviewed,reviewed_by)
  VALUES(r->>'entity',r->>'entityId',r->>'locale',r->'source',r->'text',coalesce(r->'synonyms','[]'::jsonb),r->>'status',coalesce((r->>'nativeReviewed')::boolean,false),
   CASE WHEN r->>'status'='published' THEN p_actor ELSE NULL END)
  ON CONFLICT(entity,entity_id,locale) DO UPDATE SET source=EXCLUDED.source,translated=EXCLUDED.translated,synonyms=EXCLUDED.synonyms,status=EXCLUDED.status,
   native_reviewed=EXCLUDED.native_reviewed,reviewed_by=EXCLUDED.reviewed_by,revision=localization_translations.revision+1,updated_at=now()
   WHERE localization_translations.revision=expected
  RETURNING * INTO saved;
  IF saved.entity_id IS NULL OR (saved.revision=1 AND expected<>0) THEN RAISE EXCEPTION 'Translation changed; reload before saving' USING ERRCODE='P0431'; END IF;
  IF saved.entity='product' THEN
   DELETE FROM localization_search_terms WHERE product_id=saved.entity_id::uuid AND locale=saved.locale;
   IF saved.status='published' THEN
    SELECT name INTO source_name FROM products WHERE id=saved.entity_id::uuid;
    IF source_name IS DISTINCT FROM saved.source->>'name' THEN RAISE EXCEPTION 'English product changed; refresh source text' USING ERRCODE='P0431'; END IF;
    FOR term IN SELECT DISTINCT lower(btrim(value)) FROM jsonb_array_elements_text(coalesce(r->'synonyms','[]'::jsonb)||jsonb_build_array(saved.translated->>'name')) LOOP
     IF length(term) BETWEEN 2 AND 100 THEN INSERT INTO localization_search_terms VALUES(saved.entity_id::uuid,saved.locale,term,source_name) ON CONFLICT DO NOTHING; END IF;
    END LOOP;
   END IF;
  END IF;
  INSERT INTO localization_audit(actor,action,detail) VALUES(p_actor,saved.status,jsonb_build_object('entity',saved.entity,'entityId',saved.entity_id,'locale',saved.locale,'revision',saved.revision,'nativeReviewed',saved.native_reviewed));
  total:=total+1;
 END LOOP;
 RETURN total;
END $$;
CREATE FUNCTION public.published_localization_content(p_locale text,p_targets jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF p_locale NOT IN('en','kn','tcy','hi') OR jsonb_typeof(p_targets)<>'array' OR jsonb_array_length(p_targets)>100 THEN RAISE EXCEPTION 'Invalid translation request'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('entity',t.entity,'entityId',t.entity_id,'source',t.source,'text',t.translated,'revision',t.revision)),'[]'::jsonb)
 FROM localization_translations t WHERE t.locale=p_locale AND t.status='published' AND t.entity<>'ui'
 AND EXISTS(SELECT 1 FROM jsonb_array_elements(p_targets) r WHERE r->>'entity'=t.entity AND r->>'entityId'=t.entity_id)
 AND (t.entity NOT IN('product','product_option') OR EXISTS(
  SELECT 1 FROM products p LEFT JOIN product_options o ON o.product_id=p.id
  WHERE ((t.entity='product' AND p.id::text=t.entity_id) OR (t.entity='product_option' AND o.id::text=t.entity_id))
   AND p.approval_status='approved' AND store_catalogue_is_browsable(p.store_id)
   AND (p.quick_tab_key IS NULL OR quick_tab_product_is_live(p)))));
END $$;
CREATE FUNCTION public.save_localization_dictionary(p_actor text,p_term text,p_canonical text,p_locale text,p_native_reviewed boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF p_actor IS NULL OR length(p_actor)<3 OR length(btrim(p_term)) NOT BETWEEN 2 AND 100 OR length(btrim(p_canonical)) NOT BETWEEN 2 AND 100
 OR p_locale NOT IN('en','kn','tcy','hi') OR (p_locale='tcy' AND NOT coalesce(p_native_reviewed,false)) THEN RAISE EXCEPTION 'Invalid regional search term'; END IF;
 INSERT INTO localization_dictionary(term,canonical,locale,native_reviewed,updated_by) VALUES(lower(btrim(p_term)),lower(btrim(p_canonical)),p_locale,p_native_reviewed,p_actor)
 ON CONFLICT(term) DO UPDATE SET canonical=EXCLUDED.canonical,locale=EXCLUDED.locale,native_reviewed=EXCLUDED.native_reviewed,updated_by=p_actor,updated_at=now();
 INSERT INTO localization_audit(actor,action,detail) VALUES(p_actor,'dictionary',jsonb_build_object('term',p_term,'canonical',p_canonical,'locale',p_locale));
END $$;
CREATE FUNCTION public.published_localization_ui(p_locale text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce(jsonb_object_agg(entity_id,jsonb_build_object('source',source->>'message','text',translated->>'message')),'{}'::jsonb)
 FROM localization_translations WHERE entity='ui' AND locale=p_locale AND status='published';
$$;
REVOKE ALL ON FUNCTION public.save_localization_dictionary(text,text,text,text,boolean),public.published_localization_ui(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_localization_dictionary(text,text,text,text,boolean),public.published_localization_ui(text) TO service_role;
CREATE FUNCTION public.localization_alias(p_query text) RETURNS text LANGUAGE sql STABLE SET search_path=public AS $$
 SELECT coalesce((SELECT canonical FROM localization_dictionary WHERE term=lower(btrim(p_query))),lower(btrim(p_query)));
$$;
CREATE FUNCTION public.localization_product_match(p_id uuid,p_query text) RETURNS boolean LANGUAGE sql STABLE SET search_path=public,extensions AS $$
 SELECT EXISTS(SELECT 1 FROM localization_search_terms t JOIN products p ON p.id=t.product_id
 WHERE t.product_id=p_id AND t.source_name=p.name AND (t.term % lower(btrim(p_query)) OR t.term ILIKE '%'||replace(replace(btrim(p_query),'%','\%'),'_','\_')||'%'));
$$;
DO $$ DECLARE name text; BEGIN
 FOREACH name IN ARRAY ARRAY['customer_language_preferences','localization_translations','localization_search_terms','localization_dictionary','localization_audit'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',name);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',name);
  EXECUTE format('GRANT ALL ON public.%I TO service_role',name);
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.save_localization_batch(text,jsonb),public.published_localization_content(text,jsonb),public.localization_alias(text),public.localization_product_match(uuid,text),public.localization_fields_valid(text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_localization_batch(text,jsonb),public.published_localization_content(text,jsonb) TO service_role;
CREATE OR REPLACE FUNCTION public.search_customer_product_matches(p_stores uuid[],p_query text,p_after_score double precision DEFAULT null,p_after_id uuid DEFAULT null,p_limit integer DEFAULT 31)
RETURNS TABLE(id uuid,score double precision,matched_option_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,extensions,pg_temp AS $$
 WITH term AS (
  SELECT lower(btrim(p_query)) q, CASE public.localization_alias(p_query)
   WHEN 'curd' THEN 'yogurt' WHEN 'yoghurt' THEN 'yogurt' WHEN 'atta' THEN 'flour'
   WHEN 'aloo' THEN 'potato' WHEN 'pyaaz' THEN 'onion' ELSE public.localization_alias(p_query) END alias
 ), regional AS MATERIALIZED (
  SELECT DISTINCT st.product_id FROM localization_search_terms st
  JOIN products canonical ON canonical.id=st.product_id CROSS JOIN term t
  WHERE canonical.store_id=ANY(p_stores) AND st.source_name=canonical.name
   AND (st.term % t.q OR st.term ILIKE '%'||replace(replace(t.q,'%','\%'),'_','\_')||'%')
 ), candidates AS (
  SELECT p.id,
   greatest(similarity(lower(p.name),t.q),similarity(lower(p.name),t.alias))::double precision
    + CASE WHEN lower(p.name)=t.q THEN 5 WHEN lower(p.name) LIKE t.q||'%' THEN 3 ELSE 0 END
    + ts_rank(to_tsvector('simple',p.name||' '||coalesce(p.local_name,'')),websearch_to_tsquery('simple',t.q||' OR '||t.alias))::double precision + CASE WHEN regional.product_id IS NOT NULL THEN 2 ELSE 0 END AS main_score,
   option_match.id AS option_id, option_match.score AS option_score
  FROM products p JOIN stores s ON s.id=p.store_id CROSS JOIN term t
  LEFT JOIN regional ON regional.product_id=p.id
  LEFT JOIN LATERAL (
   SELECT o.id,
    greatest(similarity(lower(o.name),t.q),similarity(lower(o.name),t.alias))::double precision
     + CASE WHEN lower(o.name)=t.q THEN 5 WHEN lower(o.name) LIKE t.q||'%' THEN 3 ELSE 0 END
     + ts_rank(to_tsvector('simple',o.name),websearch_to_tsquery('simple',t.q||' OR '||t.alias))::double precision AS score
   FROM product_options o WHERE o.product_id=p.id AND (
    lower(o.name) % t.q OR lower(o.name) % t.alias
    OR lower(o.name) LIKE '%'||replace(replace(t.q,'%','\%'),'_','\_')||'%'
    OR to_tsvector('simple',o.name) @@ websearch_to_tsquery('simple',t.q||' OR '||t.alias))
   ORDER BY score DESC,o.is_available DESC,o.sort_order,o.id LIMIT 1
  ) option_match ON true
  WHERE p.store_id=ANY(p_stores) AND cardinality(p_stores)<=20 AND length(t.q) BETWEEN 2 AND 100
   AND p.approval_status='approved' AND NOT p.preorder_enabled
   AND (p.quick_tab_key IS NULL OR public.quick_tab_product_is_live(p))
   AND (regional.product_id IS NOT NULL OR option_match.id IS NOT NULL OR p.name % t.q OR p.name % t.alias
    OR lower(p.name) LIKE '%'||replace(replace(t.q,'%','\%'),'_','\_')||'%'
    OR to_tsvector('simple',p.name||' '||coalesce(p.local_name,'')) @@ websearch_to_tsquery('simple',t.q||' OR '||t.alias))
 ), ranked AS (
  SELECT c.id,greatest(c.main_score,coalesce(c.option_score,0)) AS score,
   CASE WHEN c.option_score>c.main_score THEN c.option_id ELSE NULL END AS matched_option_id
  FROM candidates c
 )
 SELECT r.id,r.score,r.matched_option_id FROM ranked r
 WHERE p_after_score IS NULL OR (r.score,r.id)<(p_after_score,p_after_id)
 ORDER BY r.score DESC,r.id DESC LIMIT least(greatest(p_limit,1),61);
$$;

CREATE OR REPLACE FUNCTION public.store_catalogue_page_ids(
 p_store uuid, p_category uuid, p_subcategory uuid, p_query text,
 p_veg boolean, p_deals boolean, p_price_band text, p_sort text,
 p_after_score double precision, p_after_id uuid, p_limit integer)
RETURNS TABLE(id uuid, score double precision)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 WITH matches AS (
  SELECT p.id, CASE p_sort WHEN 'price_low' THEN -p.price WHEN 'price_high' THEN p.price ELSE 0 END::double precision AS score
  FROM products p JOIN stores s ON s.id=p.store_id
  LEFT JOIN sub_categories sc ON sc.id=p.sub_category_id
  LEFT JOIN categories c ON c.id=sc.category_id
  WHERE p.store_id=p_store AND (SELECT public.store_catalogue_is_browsable(p_store)) AND p.approval_status='approved' AND p.quick_tab_key IS NULL AND NOT p.preorder_enabled
   AND (p_category IS NULL OR (c.id=p_category AND c.is_active AND sc.is_active))
   AND (p_subcategory IS NULL OR (p_category IS NOT NULL AND sc.id=p_subcategory))
   AND (coalesce(p_query,'')='' OR public.localization_product_match(p.id,p_query) OR p.name ILIKE '%'||public.localization_alias(p_query)||'%' OR EXISTS (
     SELECT 1 FROM product_options o WHERE o.product_id=p.id AND o.name ILIKE '%'||p_query||'%'))
   AND (NOT p_veg OR p.is_veg IS TRUE)
   AND (NOT p_deals OR p.original_price>p.price)
   AND CASE p_price_band WHEN 'under_100' THEN p.price<100 WHEN '100_300' THEN p.price BETWEEN 100 AND 300
        WHEN 'above_300' THEN p.price>300 ELSE true END)
 SELECT m.id,m.score FROM matches m WHERE p_after_score IS NULL OR (m.score,m.id)<(p_after_score,p_after_id)
 ORDER BY m.score DESC,m.id DESC LIMIT least(greatest(p_limit,1),61);
$$;

COMMIT;
NOTIFY pgrst,'reload schema';
