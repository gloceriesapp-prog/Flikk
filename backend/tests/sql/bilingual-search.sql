\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'flikk_migrations_tests' THEN RAISE EXCEPTION 'Use isolated fixture'; END IF; END $$;
BEGIN;
-- Bilingual search (migration 20261209100000): English, Kannada script and
-- Kanglish queries find the same product; machine translations never replace
-- an admin's; stores and home tabs take Kannada names.
SET LOCAL session_replication_role=replica;
INSERT INTO zones(id,name,slug) VALUES('00000000-0000-4000-8000-00000000b100','Bilingual zone','bilingual-zone');
INSERT INTO users(id,phone,role,is_approved) VALUES('00000000-0000-4000-8000-00000000b101','+919999970001','store_owner',true);
INSERT INTO stores(id,owner_user_id,zone_id,name,category,district,phone,lat,lng) VALUES
 ('00000000-0000-4000-8000-00000000b1f1','00000000-0000-4000-8000-00000000b101','00000000-0000-4000-8000-00000000b100','Bilingual shop','grocery','Test','+919999970002',13.3,74.7);
INSERT INTO products(id,store_id,name,unit,price,category,approval_status) VALUES
 ('00000000-0000-4000-8000-00000000b001','00000000-0000-4000-8000-00000000b1f1','Sugar','kg',48,'Sugar & Jaggery','approved'),
 ('00000000-0000-4000-8000-00000000b002','00000000-0000-4000-8000-00000000b1f1','Toor Dal','kg',160,'Rice, Atta & Dal','approved'),
 ('00000000-0000-4000-8000-00000000b003','00000000-0000-4000-8000-00000000b1f1','Aashirvaad Atta','kg',62,'Rice, Atta & Dal','approved'),
 ('00000000-0000-4000-8000-00000000b004','00000000-0000-4000-8000-00000000b1f1','Nandini Toned Milk','l',27,'Milk & Dairy Drinks','approved'),
 ('00000000-0000-4000-8000-00000000b005','00000000-0000-4000-8000-00000000b1f1','Sunflower Oil','l',150,'Oils & Ghee','approved'),
 ('00000000-0000-4000-8000-00000000b006','00000000-0000-4000-8000-00000000b1f1','Sugar Free Biscuits','pc',30,'Biscuits & Bakery','approved');
-- A realistic catalogue size for the latency check.
INSERT INTO products(id,store_id,name,unit,price,category,approval_status)
 SELECT gen_random_uuid(),'00000000-0000-4000-8000-00000000b1f1','Filler item '||n||' '||md5(n::text),'pc',10,'General Store','approved' FROM generate_series(1,500) n;
SET LOCAL session_replication_role=origin;

CREATE TEMP TABLE expect(query text, product uuid);
INSERT INTO expect VALUES
 ('sugar','00000000-0000-4000-8000-00000000b001'),
 ('ಸಕ್ಕರೆ','00000000-0000-4000-8000-00000000b001'),
 ('sakkare','00000000-0000-4000-8000-00000000b001'),
 ('sakre','00000000-0000-4000-8000-00000000b001'),
 ('  SUGAR!!  ','00000000-0000-4000-8000-00000000b001'),
 ('togari bele','00000000-0000-4000-8000-00000000b002'),
 ('ತೊಗರಿ ಬೇಳೆ','00000000-0000-4000-8000-00000000b002'),
 ('toor dal','00000000-0000-4000-8000-00000000b002'),
 ('atte','00000000-0000-4000-8000-00000000b003'),
 ('godhi hittu','00000000-0000-4000-8000-00000000b003'),
 ('haalu','00000000-0000-4000-8000-00000000b004'),
 ('nandini haalu','00000000-0000-4000-8000-00000000b004'),
 ('enne','00000000-0000-4000-8000-00000000b005');
DO $$ DECLARE e record; top uuid; BEGIN
 FOR e IN SELECT * FROM expect LOOP
  SELECT m.id INTO top FROM search_customer_product_matches(ARRAY['00000000-0000-4000-8000-00000000b1f1'::uuid], e.query) m LIMIT 1;
  IF top IS DISTINCT FROM e.product THEN RAISE EXCEPTION 'Query % returned % instead of %', e.query, top, e.product; END IF;
 END LOOP;
END $$;

DO $$ BEGIN
 IF search_normalize(' Togari  Bele!! ') <> 'togari bele' THEN RAISE EXCEPTION 'normalize: %', search_normalize(' Togari  Bele!! '); END IF;
 IF search_normalize('ಸಕ್ಕರೆ।') <> 'ಸಕ್ಕರೆ' THEN RAISE EXCEPTION 'normalize Kannada danda'; END IF;
 -- Vowel signs and virama are letters, never punctuation, on any server locale.
 IF search_normalize('ತೊಗರಿ ಬೇಳೆ, ಸಕ್ಕರೆ!') <> 'ತೊಗರಿ ಬೇಳೆ ಸಕ್ಕರೆ' THEN RAISE EXCEPTION 'normalize split Kannada: %', search_normalize('ತೊಗರಿ ಬೇಳೆ, ಸಕ್ಕರೆ!'); END IF;
 IF search_normalize('a.b,c[d]e{f}g~h') <> 'a b c d e f g h' THEN RAISE EXCEPTION 'ascii punctuation: %', search_normalize('a.b,c[d]e{f}g~h'); END IF;
 IF localization_alias('sakre') <> 'sugar' OR localization_alias('ಸಕ್ಕರೆ') <> 'sugar' THEN RAISE EXCEPTION 'alias sugar'; END IF;
 IF localization_alias('nandini haalu') <> 'nandini milk' THEN RAISE EXCEPTION 'alias by word: %', localization_alias('nandini haalu'); END IF;
END $$;

-- Every reviewed alias in the JSON seed resolves (spot check of the seed).
DO $$ BEGIN
 IF (SELECT count(*) FROM localization_dictionary WHERE updated_by='grocery-aliases') < 300 THEN RAISE EXCEPTION 'alias seed missing'; END IF;
END $$;

-- Latency: index-backed, well under 150 ms on this catalogue.
DO $$ DECLARE started timestamptz; spent interval; q text; BEGIN
 FOREACH q IN ARRAY ARRAY['sugar','ಸಕ್ಕರೆ','sakre','togari bele','atte'] LOOP
  started := clock_timestamp();
  PERFORM * FROM search_customer_product_matches(ARRAY['00000000-0000-4000-8000-00000000b1f1'::uuid], q);
  spent := clock_timestamp() - started;
  RAISE NOTICE 'search % took % ms', q, round(extract(epoch FROM spent) * 1000, 1);
  IF spent > interval '150 milliseconds' THEN RAISE EXCEPTION 'search % too slow: %', q, spent; END IF;
 END LOOP;
END $$;

-- Machine translations never replace a human one; humans can replace machine.
SELECT save_localization_batch('indictrans2', '[{"entity":"product","entityId":"00000000-0000-4000-8000-00000000b001","locale":"kn","source":{"name":"Sugar"},"text":{"name":"ಸಕ್ಕರೆ"},"synonyms":["sakkare"],"status":"published"}]');
SELECT save_localization_batch('owner@example.com', '[{"entity":"product","entityId":"00000000-0000-4000-8000-00000000b001","locale":"kn","source":{"name":"Sugar"},"text":{"name":"ಬಿಳಿ ಸಕ್ಕರೆ"},"status":"published","expectedRevision":1}]');
DO $$ BEGIN
 IF (SELECT origin FROM localization_translations WHERE entity_id='00000000-0000-4000-8000-00000000b001') <> 'human' THEN RAISE EXCEPTION 'admin edit not human'; END IF;
 BEGIN
  PERFORM save_localization_batch('indictrans2', '[{"entity":"product","entityId":"00000000-0000-4000-8000-00000000b001","locale":"kn","source":{"name":"Sugar"},"text":{"name":"ಸಕ್ಕರೆ"},"status":"published","expectedRevision":2}]');
  RAISE EXCEPTION 'machine overwrote human';
 EXCEPTION WHEN SQLSTATE 'P0431' THEN NULL;
 END;
 IF (SELECT translated->>'name' FROM localization_translations WHERE entity_id='00000000-0000-4000-8000-00000000b001') <> 'ಬಿಳಿ ಸಕ್ಕರೆ' THEN RAISE EXCEPTION 'human text lost'; END IF;
END $$;

-- Stores and home tabs carry Kannada names.
SELECT save_localization_batch('owner@example.com', '[{"entity":"store","entityId":"00000000-0000-4000-8000-00000000b1f1","locale":"kn","source":{"name":"Bilingual shop"},"text":{"name":"ದ್ವಿಭಾಷಾ ಅಂಗಡಿ"},"status":"published"},{"entity":"home_tab","entityId":"00000000-0000-4000-8000-00000000b1a1","locale":"kn","source":{"name":"Fresh"},"text":{"name":"ತಾಜಾ"},"status":"published"}]');
DO $$ BEGIN
 IF (SELECT count(*) FROM localization_translations WHERE entity IN ('store','home_tab')) <> 2 THEN RAISE EXCEPTION 'store/home_tab not saved'; END IF;
END $$;
ROLLBACK;
