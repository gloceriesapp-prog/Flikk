-- search_normalize() used [[:punct:]], whose meaning depends on the server's
-- C library locale: on some glibc builds Kannada vowel signs and the virama
-- count as punctuation, which split "ಸಕ್ಕರೆ" into pieces (fresh CI database).
-- List the punctuation explicitly instead: ASCII punctuation, danda/double
-- danda, curly quotes, ellipsis, middle dot. Same result on every server.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE OR REPLACE FUNCTION public.search_normalize(p_value text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT btrim(regexp_replace(regexp_replace(regexp_replace(lower(coalesce(p_value,'')),
   '[​-‍﻿]','','g'),
   '[!-/:-@\[-`{-~·।॥‘’“”…]+',' ','g'),
   '\s+',' ','g'));
$$;
REVOKE ALL ON FUNCTION public.search_normalize(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.search_normalize(text) TO service_role;
COMMIT;
NOTIFY pgrst, 'reload schema';
