-- Structure fingerprint that verify.sql does not cover. Read-only.
-- One line per kind: name|count|md5. Both databases must print the same.
-- Brackets are ignored in constraints, indexes and views: Postgres flattens
-- "(a AND b) AND c" to "a AND b AND c" when a dump is restored.
with n as (select oid, nspname from pg_namespace where nspname in ('public', 'ops')),
line(kind, def) as (
  select 'columns', concat_ws('|', n.nspname, c.relname, a.attname, format_type(a.atttypid, a.atttypmod),
                              a.attnotnull, a.attidentity, a.attgenerated, pg_get_expr(d.adbin, d.adrelid))
  from pg_attribute a join pg_class c on c.oid = a.attrelid join n on n.oid = c.relnamespace
  left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
  where a.attnum > 0 and not a.attisdropped and c.relkind in ('r', 'p', 'v', 'm')
  union all
  select 'row security', concat_ws('|', n.nspname, c.relname, c.relrowsecurity, c.relforcerowsecurity, c.reloptions::text)
  from pg_class c join n on n.oid = c.relnamespace where c.relkind in ('r', 'p', 'v')
  union all
  select 'constraints', concat_ws('|', n.nspname, conrelid::regclass, conname, convalidated, translate(pg_get_constraintdef(k.oid), '()', ''))
  from pg_constraint k join n on n.oid = k.connamespace
  union all
  select 'indexes', translate(pg_get_indexdef(i.indexrelid), '()', '')
  from pg_index i join pg_class c on c.oid = i.indexrelid join n on n.oid = c.relnamespace
  union all
  select 'views', concat_ws('|', n.nspname, c.relname, translate(pg_get_viewdef(c.oid), '()', ''))
  from pg_class c join n on n.oid = c.relnamespace where c.relkind in ('v', 'm')
  union all
  select 'functions', pg_get_functiondef(p.oid)
  from pg_proc p join n on n.oid = p.pronamespace where p.prokind in ('f', 'p')
  union all
  select 'triggers', concat_ws('|', t.tgenabled, pg_get_triggerdef(t.oid))
  from pg_trigger t join pg_class c on c.oid = t.tgrelid join n on n.oid = c.relnamespace where not t.tgisinternal
  union all
  select 'sequences', concat_ws('|', schemaname, sequencename, last_value, increment_by, max_value)
  from pg_sequences where schemaname in ('public', 'ops')
  union all
  select 'live updates', concat_ws('|', pubname, schemaname, tablename)
  from pg_publication_tables where pubname = 'supabase_realtime'
  union all
  select 'vault keys', concat_ws('|', name, encode(sha256(convert_to(decrypted_secret, 'UTF8')), 'hex'))
  from vault.decrypted_secrets
)
select format('%s|%s|%s', kind, count(*), md5(string_agg(def, E'\n' order by def collate "C")))
from line group by kind order by kind;
