-- Bilingual catalogue and search (2026-12-09). NOT APPLIED: apply only after
-- the owner says "migrate it".
--   1. localization_translations.origin: 'machine' (batch/auto) | 'human' (admin).
--      A machine write never replaces a human translation.
--   2. Stores and home tabs can carry Kannada names (entities store, home_tab).
--   3. search_normalize(): lower, trim, collapse spaces, strip Latin/Kannada
--      punctuation and zero-width joiners.
--   4. localization_alias(): whole phrase, then word by word, with a typo-
--      tolerant nearest dictionary term, so "ಸಕ್ಕರೆ", "sakkare" and "sakre"
--      all mean sugar and "togari bele" means toor dal.
--   5. Reviewed grocery aliases (packages/localization/grocery-aliases.json).
--   6. Product search ranks exact > prefix > alias > trigram similarity, with
--      word-level typo tolerance ("atte" finds Aashirvaad Atta).
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.localization_translations
  ADD COLUMN IF NOT EXISTS origin text NOT NULL DEFAULT 'machine' CHECK (origin IN ('machine','human'));
UPDATE public.localization_translations SET origin = 'human'
 WHERE reviewed_by IS NOT NULL AND reviewed_by NOT IN ('auto-translate','indictrans2');

ALTER TABLE public.localization_translations DROP CONSTRAINT IF EXISTS localization_translations_entity_check;
ALTER TABLE public.localization_translations ADD CONSTRAINT localization_translations_entity_check
  CHECK (entity IN ('product','category','section','product_option','ui','notification','home_content','store','home_tab'));

CREATE OR REPLACE FUNCTION public.localization_fields_valid(p_entity text,p_value jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE allowed text[]; k text; v jsonb;
BEGIN
 allowed:=CASE p_entity WHEN 'product' THEN ARRAY['name','description'] WHEN 'product_option' THEN ARRAY['name']
 WHEN 'category' THEN ARRAY['name'] WHEN 'section' THEN ARRAY['title','subtitle','buttonText']
 WHEN 'home_content' THEN ARRAY['title','subtitle','buttonText','description','origin'] WHEN 'ui' THEN ARRAY['message'] WHEN 'notification' THEN ARRAY['title','body']
 WHEN 'store' THEN ARRAY['name'] WHEN 'home_tab' THEN ARRAY['name'] END;
 IF allowed IS NULL OR jsonb_typeof(p_value)<>'object' OR p_value='{}'::jsonb THEN RETURN false; END IF;
 FOR k,v IN SELECT * FROM jsonb_each(p_value) LOOP
  IF NOT k=ANY(allowed) OR jsonb_typeof(v)<>'string' OR length(p_value->>k)>10000 THEN RETURN false; END IF;
 END LOOP;
 RETURN true;
END $$;

-- As 20261203120000 plus origin: explicit per record, else by actor.
CREATE OR REPLACE FUNCTION public.save_localization_batch(p_actor text,p_records jsonb) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r jsonb; saved localization_translations; expected integer; total integer:=0; term text; source_name text; rec_origin text;
BEGIN
 IF p_actor IS NULL OR length(p_actor)<3 OR jsonb_typeof(p_records)<>'array' OR jsonb_array_length(p_records) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Invalid localization batch'; END IF;
 FOR r IN SELECT * FROM jsonb_array_elements(p_records) LOOP
  expected:=coalesce((r->>'expectedRevision')::integer,0);
  rec_origin:=coalesce(r->>'origin', CASE WHEN p_actor IN ('auto-translate','indictrans2') THEN 'machine' ELSE 'human' END);
  INSERT INTO localization_translations(entity,entity_id,locale,source,translated,synonyms,status,native_reviewed,reviewed_by,origin)
  VALUES(r->>'entity',r->>'entityId',r->>'locale',r->'source',r->'text',coalesce(r->'synonyms','[]'::jsonb),r->>'status',coalesce((r->>'nativeReviewed')::boolean,false),
   CASE WHEN r->>'status'='published' THEN p_actor ELSE NULL END,rec_origin)
  ON CONFLICT(entity,entity_id,locale) DO UPDATE SET source=EXCLUDED.source,translated=EXCLUDED.translated,synonyms=EXCLUDED.synonyms,status=EXCLUDED.status,
   native_reviewed=EXCLUDED.native_reviewed,reviewed_by=EXCLUDED.reviewed_by,origin=EXCLUDED.origin,revision=localization_translations.revision+1,updated_at=now()
   WHERE localization_translations.revision=expected
    AND NOT (localization_translations.origin='human' AND EXCLUDED.origin='machine')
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
  INSERT INTO localization_audit(actor,action,detail) VALUES(p_actor,saved.status,jsonb_build_object('entity',saved.entity,'entityId',saved.entity_id,'locale',saved.locale,'revision',saved.revision,'nativeReviewed',saved.native_reviewed,'origin',saved.origin));
  total:=total+1;
 END LOOP;
 RETURN total;
END $$;

CREATE OR REPLACE FUNCTION public.search_normalize(p_value text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT btrim(regexp_replace(regexp_replace(regexp_replace(lower(coalesce(p_value,'')),
   '[\u200B-\u200D\uFEFF]','','g'),
   '[[:punct:]\u0964\u0965\u2018\u2019\u201C\u201D]+',' ','g'),
   '\s+',' ','g'));
$$;

CREATE INDEX IF NOT EXISTS localization_dictionary_term_trgm ON public.localization_dictionary USING gin (term extensions.gin_trgm_ops);

-- Phrase first ("togari bele"), then word by word ("nandini haalu" -> "nandini
-- milk"), with a typo-tolerant nearest term for words of 4+ letters ("sakre").
CREATE OR REPLACE FUNCTION public.localization_alias(p_query text) RETURNS text
LANGUAGE sql STABLE SET search_path=public,extensions,pg_temp AS $$
 WITH q AS (SELECT public.search_normalize(p_query) v),
 word AS (
  SELECT i, coalesce(
   (SELECT d.canonical FROM localization_dictionary d WHERE d.term=w),
   (SELECT d.canonical FROM localization_dictionary d WHERE length(w)>=4 AND d.term % w AND similarity(d.term,w)>=0.4
     ORDER BY similarity(d.term,w) DESC, d.term LIMIT 1),
   w) canonical
  FROM q, unnest(string_to_array(q.v,' ')) WITH ORDINALITY AS u(w,i)
 )
 SELECT coalesce((SELECT d.canonical FROM localization_dictionary d, q WHERE d.term=q.v),
  (SELECT string_agg(canonical,' ' ORDER BY i) FROM word), (SELECT v FROM q));
$$;

INSERT INTO public.localization_dictionary(term,canonical,locale,updated_by) VALUES
 ('sakkare','sugar','en','grocery-aliases'),
 ('sakre','sugar','en','grocery-aliases'),
 ('sakkre','sugar','en','grocery-aliases'),
 ('sakkari','sugar','en','grocery-aliases'),
 ('ಸಕ್ಕರೆ','sugar','kn','grocery-aliases'),
 ('cheeni','sugar','en','grocery-aliases'),
 ('chini','sugar','en','grocery-aliases'),
 ('togari bele','toor dal','en','grocery-aliases'),
 ('togaribele','toor dal','en','grocery-aliases'),
 ('thogari bele','toor dal','en','grocery-aliases'),
 ('togari','toor dal','en','grocery-aliases'),
 ('ತೊಗರಿ ಬೇಳೆ','toor dal','kn','grocery-aliases'),
 ('ತೊಗರಿಬೇಳೆ','toor dal','kn','grocery-aliases'),
 ('arhar dal','toor dal','en','grocery-aliases'),
 ('tuvar dal','toor dal','en','grocery-aliases'),
 ('tur dal','toor dal','en','grocery-aliases'),
 ('godhi hittu','atta','en','grocery-aliases'),
 ('godi hittu','atta','en','grocery-aliases'),
 ('godhi','atta','en','grocery-aliases'),
 ('ಗೋಧಿ ಹಿಟ್ಟು','atta','kn','grocery-aliases'),
 ('wheat flour','atta','en','grocery-aliases'),
 ('gehu atta','atta','en','grocery-aliases'),
 ('aata','atta','en','grocery-aliases'),
 ('akki','rice','en','grocery-aliases'),
 ('ಅಕ್ಕಿ','rice','kn','grocery-aliases'),
 ('chawal','rice','en','grocery-aliases'),
 ('chaval','rice','en','grocery-aliases'),
 ('enne','oil','en','grocery-aliases'),
 ('yenne','oil','en','grocery-aliases'),
 ('ಎಣ್ಣೆ','oil','kn','grocery-aliases'),
 ('kobbari enne','coconut oil','en','grocery-aliases'),
 ('tengina enne','coconut oil','en','grocery-aliases'),
 ('ಕೊಬ್ಬರಿ ಎಣ್ಣೆ','coconut oil','kn','grocery-aliases'),
 ('ತೆಂಗಿನ ಎಣ್ಣೆ','coconut oil','kn','grocery-aliases'),
 ('surya kanthi enne','sunflower oil','en','grocery-aliases'),
 ('ಸೂರ್ಯಕಾಂತಿ ಎಣ್ಣೆ','sunflower oil','kn','grocery-aliases'),
 ('haalu','milk','en','grocery-aliases'),
 ('halu','milk','en','grocery-aliases'),
 ('ಹಾಲು','milk','kn','grocery-aliases'),
 ('doodh','milk','en','grocery-aliases'),
 ('dudh','milk','en','grocery-aliases'),
 ('mosaru','curd','en','grocery-aliases'),
 ('mosru','curd','en','grocery-aliases'),
 ('ಮೊಸರು','curd','kn','grocery-aliases'),
 ('dahi','curd','en','grocery-aliases'),
 ('yogurt','curd','en','grocery-aliases'),
 ('yoghurt','curd','en','grocery-aliases'),
 ('majjige','buttermilk','en','grocery-aliases'),
 ('ಮಜ್ಜಿಗೆ','buttermilk','kn','grocery-aliases'),
 ('chaas','buttermilk','en','grocery-aliases'),
 ('chaach','buttermilk','en','grocery-aliases'),
 ('tuppa','ghee','en','grocery-aliases'),
 ('thuppa','ghee','en','grocery-aliases'),
 ('ತುಪ್ಪ','ghee','kn','grocery-aliases'),
 ('desi ghee','ghee','en','grocery-aliases'),
 ('benne','butter','en','grocery-aliases'),
 ('ಬೆಣ್ಣೆ','butter','kn','grocery-aliases'),
 ('makhan','butter','en','grocery-aliases'),
 ('panir','paneer','en','grocery-aliases'),
 ('ಪನೀರ್','paneer','kn','grocery-aliases'),
 ('cottage cheese','paneer','en','grocery-aliases'),
 ('uppu','salt','en','grocery-aliases'),
 ('ಉಪ್ಪು','salt','kn','grocery-aliases'),
 ('namak','salt','en','grocery-aliases'),
 ('sooji','rava','en','grocery-aliases'),
 ('suji','rava','en','grocery-aliases'),
 ('semolina','rava','en','grocery-aliases'),
 ('ravai','rava','en','grocery-aliases'),
 ('ರವೆ','rava','kn','grocery-aliases'),
 ('ರವಾ','rava','kn','grocery-aliases'),
 ('bombay rava','rava','en','grocery-aliases'),
 ('bella','jaggery','en','grocery-aliases'),
 ('ಬೆಲ್ಲ','jaggery','kn','grocery-aliases'),
 ('gud','jaggery','en','grocery-aliases'),
 ('gur','jaggery','en','grocery-aliases'),
 ('chaha','tea','en','grocery-aliases'),
 ('chai','tea','en','grocery-aliases'),
 ('ಚಹಾ','tea','kn','grocery-aliases'),
 ('tea powder','tea','en','grocery-aliases'),
 ('tea leaves','tea','en','grocery-aliases'),
 ('kaapi','coffee','en','grocery-aliases'),
 ('kapi','coffee','en','grocery-aliases'),
 ('ಕಾಫಿ','coffee','kn','grocery-aliases'),
 ('filter coffee','coffee','en','grocery-aliases'),
 ('motte','egg','en','grocery-aliases'),
 ('ಮೊಟ್ಟೆ','egg','kn','grocery-aliases'),
 ('anda','egg','en','grocery-aliases'),
 ('eggs','egg','en','grocery-aliases'),
 ('koli','chicken','en','grocery-aliases'),
 ('kozhi','chicken','en','grocery-aliases'),
 ('ಕೋಳಿ','chicken','kn','grocery-aliases'),
 ('murgi','chicken','en','grocery-aliases'),
 ('chikan','chicken','en','grocery-aliases'),
 ('meenu','fish','en','grocery-aliases'),
 ('minu','fish','en','grocery-aliases'),
 ('ಮೀನು','fish','kn','grocery-aliases'),
 ('machli','fish','en','grocery-aliases'),
 ('bangude','mackerel','en','grocery-aliases'),
 ('bangdo','mackerel','en','grocery-aliases'),
 ('ಬಂಗುಡೆ','mackerel','kn','grocery-aliases'),
 ('boothai','sardine','en','grocery-aliases'),
 ('bhoothai','sardine','en','grocery-aliases'),
 ('tarle','sardine','en','grocery-aliases'),
 ('ಬೂತಾಯಿ','sardine','kn','grocery-aliases'),
 ('sigadi','prawns','en','grocery-aliases'),
 ('yetti','prawns','en','grocery-aliases'),
 ('ಸಿಗಡಿ','prawns','kn','grocery-aliases'),
 ('jhinga','prawns','en','grocery-aliases'),
 ('shrimp','prawns','en','grocery-aliases'),
 ('kuri mamsa','mutton','en','grocery-aliases'),
 ('ಕುರಿ ಮಾಂಸ','mutton','kn','grocery-aliases'),
 ('goat meat','mutton','en','grocery-aliases'),
 ('eerulli','onion','en','grocery-aliases'),
 ('irulli','onion','en','grocery-aliases'),
 ('ಈರುಳ್ಳಿ','onion','kn','grocery-aliases'),
 ('pyaaz','onion','en','grocery-aliases'),
 ('pyaz','onion','en','grocery-aliases'),
 ('kanda','onion','en','grocery-aliases'),
 ('alugadde','potato','en','grocery-aliases'),
 ('aloo','potato','en','grocery-aliases'),
 ('alu','potato','en','grocery-aliases'),
 ('ಆಲೂಗಡ್ಡೆ','potato','kn','grocery-aliases'),
 ('batata','potato','en','grocery-aliases'),
 ('tomato hannu','tomato','en','grocery-aliases'),
 ('ಟೊಮೆಟೊ','tomato','kn','grocery-aliases'),
 ('tamatar','tomato','en','grocery-aliases'),
 ('tamato','tomato','en','grocery-aliases'),
 ('bellulli','garlic','en','grocery-aliases'),
 ('ಬೆಳ್ಳುಳ್ಳಿ','garlic','kn','grocery-aliases'),
 ('lahsun','garlic','en','grocery-aliases'),
 ('shunti','ginger','en','grocery-aliases'),
 ('ಶುಂಠಿ','ginger','kn','grocery-aliases'),
 ('adrak','ginger','en','grocery-aliases'),
 ('hasi menasinakai','green chilli','en','grocery-aliases'),
 ('hasimenasu','green chilli','en','grocery-aliases'),
 ('ಹಸಿ ಮೆಣಸಿನಕಾಯಿ','green chilli','kn','grocery-aliases'),
 ('hari mirch','green chilli','en','grocery-aliases'),
 ('menasina pudi','chilli powder','en','grocery-aliases'),
 ('khara pudi','chilli powder','en','grocery-aliases'),
 ('ಮೆಣಸಿನ ಪುಡಿ','chilli powder','kn','grocery-aliases'),
 ('lal mirch','chilli powder','en','grocery-aliases'),
 ('menasu','pepper','en','grocery-aliases'),
 ('kari menasu','pepper','en','grocery-aliases'),
 ('ಕಾಳು ಮೆಣಸು','pepper','kn','grocery-aliases'),
 ('kali mirch','pepper','en','grocery-aliases'),
 ('arishina','turmeric','en','grocery-aliases'),
 ('arisina','turmeric','en','grocery-aliases'),
 ('ಅರಿಶಿನ','turmeric','kn','grocery-aliases'),
 ('haldi','turmeric','en','grocery-aliases'),
 ('kottambari','coriander','en','grocery-aliases'),
 ('kothambari','coriander','en','grocery-aliases'),
 ('ಕೊತ್ತಂಬರಿ','coriander','kn','grocery-aliases'),
 ('dhania','coriander','en','grocery-aliases'),
 ('dhaniya','coriander','en','grocery-aliases'),
 ('jeerige','cumin','en','grocery-aliases'),
 ('jeera','cumin','en','grocery-aliases'),
 ('ಜೀರಿಗೆ','cumin','kn','grocery-aliases'),
 ('sasive','mustard','en','grocery-aliases'),
 ('saasive','mustard','en','grocery-aliases'),
 ('ಸಾಸಿವೆ','mustard','kn','grocery-aliases'),
 ('rai','mustard','en','grocery-aliases'),
 ('menthya','fenugreek','en','grocery-aliases'),
 ('ಮೆಂತ್ಯ','fenugreek','kn','grocery-aliases'),
 ('methi','fenugreek','en','grocery-aliases'),
 ('karibevu','curry leaves','en','grocery-aliases'),
 ('karibevina soppu','curry leaves','en','grocery-aliases'),
 ('ಕರಿಬೇವು','curry leaves','kn','grocery-aliases'),
 ('kadi patta','curry leaves','en','grocery-aliases'),
 ('hunase','tamarind','en','grocery-aliases'),
 ('hunasehannu','tamarind','en','grocery-aliases'),
 ('ಹುಣಸೆ','tamarind','kn','grocery-aliases'),
 ('imli','tamarind','en','grocery-aliases'),
 ('tengina kai','coconut','en','grocery-aliases'),
 ('tenginakai','coconut','en','grocery-aliases'),
 ('ತೆಂಗಿನಕಾಯಿ','coconut','kn','grocery-aliases'),
 ('nariyal','coconut','en','grocery-aliases'),
 ('balehannu','banana','en','grocery-aliases'),
 ('bale hannu','banana','en','grocery-aliases'),
 ('ಬಾಳೆಹಣ್ಣು','banana','kn','grocery-aliases'),
 ('kela','banana','en','grocery-aliases'),
 ('mavina hannu','mango','en','grocery-aliases'),
 ('mavu','mango','en','grocery-aliases'),
 ('ಮಾವಿನಹಣ್ಣು','mango','kn','grocery-aliases'),
 ('aam','mango','en','grocery-aliases'),
 ('nimbe hannu','lemon','en','grocery-aliases'),
 ('nimbe','lemon','en','grocery-aliases'),
 ('ನಿಂಬೆ','lemon','kn','grocery-aliases'),
 ('nimbu','lemon','en','grocery-aliases'),
 ('sebu','apple','en','grocery-aliases'),
 ('ಸೇಬು','apple','kn','grocery-aliases'),
 ('seb','apple','en','grocery-aliases'),
 ('kittale','orange','en','grocery-aliases'),
 ('ಕಿತ್ತಳೆ','orange','kn','grocery-aliases'),
 ('santra','orange','en','grocery-aliases'),
 ('drakshi','grapes','en','grocery-aliases'),
 ('ದ್ರಾಕ್ಷಿ','grapes','kn','grocery-aliases'),
 ('angoor','grapes','en','grocery-aliases'),
 ('badane kai','brinjal','en','grocery-aliases'),
 ('badanekai','brinjal','en','grocery-aliases'),
 ('ಬದನೆಕಾಯಿ','brinjal','kn','grocery-aliases'),
 ('baingan','brinjal','en','grocery-aliases'),
 ('eggplant','brinjal','en','grocery-aliases'),
 ('hurali kai','beans','en','grocery-aliases'),
 ('huralikai','beans','en','grocery-aliases'),
 ('ಹುರುಳಿಕಾಯಿ','beans','kn','grocery-aliases'),
 ('ele kosu','cabbage','en','grocery-aliases'),
 ('elekosu','cabbage','en','grocery-aliases'),
 ('ಎಲೆಕೋಸು','cabbage','kn','grocery-aliases'),
 ('patta gobi','cabbage','en','grocery-aliases'),
 ('hoo kosu','cauliflower','en','grocery-aliases'),
 ('hookosu','cauliflower','en','grocery-aliases'),
 ('ಹೂಕೋಸು','cauliflower','kn','grocery-aliases'),
 ('gobi','cauliflower','en','grocery-aliases'),
 ('gajjari','carrot','en','grocery-aliases'),
 ('ಗಜ್ಜರಿ','carrot','kn','grocery-aliases'),
 ('gajar','carrot','en','grocery-aliases'),
 ('southekai','cucumber','en','grocery-aliases'),
 ('sautekai','cucumber','en','grocery-aliases'),
 ('ಸೌತೆಕಾಯಿ','cucumber','kn','grocery-aliases'),
 ('kheera','cucumber','en','grocery-aliases'),
 ('bende kai','ladies finger','en','grocery-aliases'),
 ('bendekai','ladies finger','en','grocery-aliases'),
 ('ಬೆಂಡೆಕಾಯಿ','ladies finger','kn','grocery-aliases'),
 ('bhindi','ladies finger','en','grocery-aliases'),
 ('okra','ladies finger','en','grocery-aliases'),
 ('nugge kai','drumstick','en','grocery-aliases'),
 ('nuggekai','drumstick','en','grocery-aliases'),
 ('ನುಗ್ಗೆಕಾಯಿ','drumstick','kn','grocery-aliases'),
 ('moringa','drumstick','en','grocery-aliases'),
 ('palak','spinach','en','grocery-aliases'),
 ('palya soppu','spinach','en','grocery-aliases'),
 ('ಪಾಲಕ್','spinach','kn','grocery-aliases'),
 ('basale soppu','spinach','en','grocery-aliases'),
 ('hagalakai','bitter gourd','en','grocery-aliases'),
 ('ಹಾಗಲಕಾಯಿ','bitter gourd','kn','grocery-aliases'),
 ('karela','bitter gourd','en','grocery-aliases'),
 ('kumbalakai','pumpkin','en','grocery-aliases'),
 ('ಕುಂಬಳಕಾಯಿ','pumpkin','kn','grocery-aliases'),
 ('kaddu','pumpkin','en','grocery-aliases'),
 ('batani','green peas','en','grocery-aliases'),
 ('ಬಟಾಣಿ','green peas','kn','grocery-aliases'),
 ('matar','green peas','en','grocery-aliases'),
 ('kadalekai','groundnut','en','grocery-aliases'),
 ('kadle kai','groundnut','en','grocery-aliases'),
 ('ಕಡಲೆಕಾಯಿ','groundnut','kn','grocery-aliases'),
 ('peanut','groundnut','en','grocery-aliases'),
 ('mungfali','groundnut','en','grocery-aliases'),
 ('kadale bele','chana dal','en','grocery-aliases'),
 ('kadalebele','chana dal','en','grocery-aliases'),
 ('ಕಡಲೆ ಬೇಳೆ','chana dal','kn','grocery-aliases'),
 ('bengal gram','chana dal','en','grocery-aliases'),
 ('hesaru bele','moong dal','en','grocery-aliases'),
 ('hesarubele','moong dal','en','grocery-aliases'),
 ('ಹೆಸರು ಬೇಳೆ','moong dal','kn','grocery-aliases'),
 ('green gram dal','moong dal','en','grocery-aliases'),
 ('uddina bele','urad dal','en','grocery-aliases'),
 ('uddu','urad dal','en','grocery-aliases'),
 ('ಉದ್ದಿನ ಬೇಳೆ','urad dal','kn','grocery-aliases'),
 ('black gram','urad dal','en','grocery-aliases'),
 ('bele','dal','en','grocery-aliases'),
 ('ಬೇಳೆ','dal','kn','grocery-aliases'),
 ('daal','dal','en','grocery-aliases'),
 ('avalakki','poha','en','grocery-aliases'),
 ('ಅವಲಕ್ಕಿ','poha','kn','grocery-aliases'),
 ('flattened rice','poha','en','grocery-aliases'),
 ('beaten rice','poha','en','grocery-aliases'),
 ('ragi hittu','ragi','en','grocery-aliases'),
 ('ರಾಗಿ','ragi','kn','grocery-aliases'),
 ('finger millet','ragi','en','grocery-aliases'),
 ('nachni','ragi','en','grocery-aliases'),
 ('shavige','vermicelli','en','grocery-aliases'),
 ('semige','vermicelli','en','grocery-aliases'),
 ('ಶ್ಯಾವಿಗೆ','vermicelli','kn','grocery-aliases'),
 ('sevai','vermicelli','en','grocery-aliases'),
 ('hittu','flour','en','grocery-aliases'),
 ('ಹಿಟ್ಟು','flour','kn','grocery-aliases'),
 ('maida hittu','maida','en','grocery-aliases'),
 ('ಮೈದಾ','maida','kn','grocery-aliases'),
 ('all purpose flour','maida','en','grocery-aliases'),
 ('kadale hittu','besan','en','grocery-aliases'),
 ('ಕಡಲೆ ಹಿಟ್ಟು','besan','kn','grocery-aliases'),
 ('gram flour','besan','en','grocery-aliases'),
 ('godambi','cashew','en','grocery-aliases'),
 ('godhambi','cashew','en','grocery-aliases'),
 ('ಗೋಡಂಬಿ','cashew','kn','grocery-aliases'),
 ('kaju','cashew','en','grocery-aliases'),
 ('badami','almond','en','grocery-aliases'),
 ('ಬಾದಾಮಿ','almond','kn','grocery-aliases'),
 ('badam','almond','en','grocery-aliases'),
 ('ona drakshi','raisins','en','grocery-aliases'),
 ('ಒಣ ದ್ರಾಕ್ಷಿ','raisins','kn','grocery-aliases'),
 ('kishmish','raisins','en','grocery-aliases'),
 ('elakki','cardamom','en','grocery-aliases'),
 ('yelakki','cardamom','en','grocery-aliases'),
 ('ಏಲಕ್ಕಿ','cardamom','kn','grocery-aliases'),
 ('elaichi','cardamom','en','grocery-aliases'),
 ('lavanga','cloves','en','grocery-aliases'),
 ('ಲವಂಗ','cloves','kn','grocery-aliases'),
 ('laung','cloves','en','grocery-aliases'),
 ('chakke','cinnamon','en','grocery-aliases'),
 ('ಚಕ್ಕೆ','cinnamon','kn','grocery-aliases'),
 ('dalchini','cinnamon','en','grocery-aliases'),
 ('uppinakai','pickle','en','grocery-aliases'),
 ('uppinkai','pickle','en','grocery-aliases'),
 ('ಉಪ್ಪಿನಕಾಯಿ','pickle','kn','grocery-aliases'),
 ('achar','pickle','en','grocery-aliases'),
 ('achaar','pickle','en','grocery-aliases'),
 ('happala','papad','en','grocery-aliases'),
 ('ಹಪ್ಪಳ','papad','kn','grocery-aliases'),
 ('pappadam','papad','en','grocery-aliases'),
 ('bred','bread','en','grocery-aliases'),
 ('ಬ್ರೆಡ್','bread','kn','grocery-aliases'),
 ('pav','bread','en','grocery-aliases'),
 ('biscuits','biscuit','en','grocery-aliases'),
 ('ಬಿಸ್ಕೆಟ್','biscuit','kn','grocery-aliases'),
 ('cookies','biscuit','en','grocery-aliases'),
 ('sabunu','soap','en','grocery-aliases'),
 ('ಸಾಬೂನು','soap','kn','grocery-aliases'),
 ('sabun','soap','en','grocery-aliases'),
 ('batte sabunu','detergent','en','grocery-aliases'),
 ('washing powder','detergent','en','grocery-aliases'),
 ('hallu pudi','toothpaste','en','grocery-aliases'),
 ('ಟೂತ್ ಪೇಸ್ಟ್','toothpaste','kn','grocery-aliases'),
 ('neeru','water','en','grocery-aliases'),
 ('ನೀರು','water','kn','grocery-aliases'),
 ('pani','water','en','grocery-aliases'),
 ('benki potna','matchbox','en','grocery-aliases'),
 ('ಬೆಂಕಿಪೊಟ್ಟಣ','matchbox','kn','grocery-aliases'),
 ('matchstick','matchbox','en','grocery-aliases'),
 ('agarbatti','incense sticks','en','grocery-aliases'),
 ('oodabatti','incense sticks','en','grocery-aliases'),
 ('ಊದುಬತ್ತಿ','incense sticks','kn','grocery-aliases'),
 ('deepada enne','lamp oil','en','grocery-aliases'),
 ('ದೀಪದ ಎಣ್ಣೆ','lamp oil','kn','grocery-aliases'),
 ('karpoora','camphor','en','grocery-aliases'),
 ('ಕರ್ಪೂರ','camphor','kn','grocery-aliases'),
 ('kapur','camphor','en','grocery-aliases'),
 ('nudals','noodles','en','grocery-aliases'),
 ('ನೂಡಲ್ಸ್','noodles','kn','grocery-aliases'),
 ('aiskrim','ice cream','en','grocery-aliases'),
 ('ಐಸ್ ಕ್ರೀಮ್','ice cream','kn','grocery-aliases'),
 ('chaklet','chocolate','en','grocery-aliases'),
 ('chocklate','chocolate','en','grocery-aliases'),
 ('ಚಾಕೊಲೇಟ್','chocolate','kn','grocery-aliases'),
 ('jenu','honey','en','grocery-aliases'),
 ('jenu tuppa','honey','en','grocery-aliases'),
 ('ಜೇನುತುಪ್ಪ','honey','kn','grocery-aliases'),
 ('shahad','honey','en','grocery-aliases')
ON CONFLICT (term) DO NOTHING;

CREATE OR REPLACE FUNCTION public.search_customer_product_matches(p_stores uuid[],p_query text,p_after_score double precision DEFAULT null,p_after_id uuid DEFAULT null,p_limit integer DEFAULT 31)
RETURNS TABLE(id uuid,score double precision,matched_option_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,extensions,pg_temp AS $$
 WITH term AS (
  SELECT n.q, a.alias, replace(replace(a.alias,'%','\%'),'_','\_') alias_like
  FROM (SELECT public.search_normalize(p_query) q) n CROSS JOIN LATERAL (SELECT public.localization_alias(p_query) alias) a
 ), regional AS MATERIALIZED (
  SELECT DISTINCT st.product_id FROM localization_search_terms st
  JOIN products canonical ON canonical.id=st.product_id CROSS JOIN term t
  WHERE canonical.store_id=ANY(p_stores) AND st.source_name=canonical.name
   AND (st.term % t.q OR st.term ILIKE '%'||replace(replace(t.q,'%','\%'),'_','\_')||'%')
 ), candidates AS (
  SELECT p.id,
   greatest(similarity(lower(p.name),t.q),similarity(lower(p.name),t.alias),word_similarity(t.q,lower(p.name))*0.8)::double precision
    + CASE WHEN lower(p.name)=t.q THEN 5 WHEN lower(p.name) LIKE t.q||'%' THEN 3
           WHEN t.alias<>t.q AND lower(p.name) LIKE '%'||t.alias_like||'%' THEN 2.5 ELSE 0 END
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
    OR (t.alias<>t.q AND lower(p.name) LIKE '%'||t.alias_like||'%')
    OR (length(t.q)>=4 AND word_similarity(t.q,lower(p.name))>=0.4)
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


REVOKE ALL ON FUNCTION public.search_normalize(text),public.localization_alias(text),public.localization_fields_valid(text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.search_normalize(text),public.localization_alias(text),public.localization_fields_valid(text,jsonb),public.save_localization_batch(text,jsonb) TO service_role;
COMMIT;
NOTIFY pgrst, 'reload schema';
