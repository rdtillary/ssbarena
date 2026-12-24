-- Nightly backup in small pages (24 Dec 2026). Whole tables as one JSON hit the 8 s statement
-- timeout (mock_tests, ~25 MB of JSON) or ran the 512 MB web server out of memory.
-- Returns {"n":160,"last":["key of the last row"],"rows":[...]}. The website reads it as a stream
-- (lib/backup.ts), so the order and spacing of these keys must stay as they are.
-- Pass "last" back as p_after for the next page; n = 0 means the table is finished.
create or replace function public.backup_table_page(p_schema text, p_table text, p_after jsonb default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  rel regclass := format('%I.%I', p_schema, p_table)::regclass;
  cols text;
  vals text;
  keys text;
  lim int;
  r json;
begin
  if p_schema not in ('public', 'auth') then raise exception 'schema not allowed'; end if;
  select string_agg(format('t.%I', a.attname), ', ' order by k.i),
         string_agg(format('($1->>%s)::%s', k.i - 1, format_type(a.atttypid, a.atttypmod)), ', ' order by k.i),
         string_agg(format('to_jsonb(t.%I)', a.attname), ', ' order by k.i)
    into cols, vals, keys
  from pg_index x, unnest(x.indkey::int[]) with ordinality k(att, i)
  join pg_attribute a on a.attrelid = rel and a.attnum = k.att
  where x.indrelid = rel and x.indisprimary;
  if cols is null then raise exception 'no primary key on %', rel; end if;

  -- About 1 MB on disk per page, 50 to 2000 rows.
  select greatest(50, least(2000, 1000000 / greatest(1, pg_total_relation_size(rel) / greatest(1, c.reltuples::bigint))))
    into lim from pg_class c where c.oid = rel;

  execute format(
    'select (''{"n":'' || count(*) || '',"last":'' || coalesce((array_agg(k order by n desc))[1]::text, ''null'') || '',"rows":['' || coalesce(string_agg(j, '','' order by n), '''') || '']}'')::json
     from (select row_to_json(t)::text j, jsonb_build_array(%s) k, row_number() over (order by %s) n
           from %s t %s order by %s limit %s) s',
    keys, cols, rel, case when p_after is null then '' else format('where (%s) > (%s)', cols, vals) end, cols, lim)
    into r using p_after;
  return r;
end $$;
revoke all on function public.backup_table_page(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.backup_table_page(text, text, jsonb) to service_role;

-- Two later tries each night (3:10 and 4:10 AM IST); they do nothing when a good backup exists.
select cron.schedule('db-backup-retry', '40 21,22 * * *', replace(command, '/api/ops/backup?', '/api/ops/backup?retry=1&'))
from cron.job where jobname = 'db-backup-nightly';
