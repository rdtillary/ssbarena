-- GitHub news for the Telegram reports. The website can't ask GitHub itself: Render's shared address
-- is over GitHub's free hourly limit. The database has its own address, so it asks (pg_net), and
-- returns only the few fields needed. Each call returns the answers to the previous call's
-- questions and asks again, so news is one call (10 minutes) old.
alter table public.telegram_config add column if not exists github_requests jsonb;

create or replace function public.telegram_github()
returns jsonb language plpgsql security definer set search_path = public, net as $$
declare
  asked jsonb;
  ids jsonb := '{}';
  q record;
  r record;
  runs jsonb := '[]';
  releases jsonb;
  commits jsonb;
  bad jsonb := '[]';
begin
  select github_requests into asked from public.telegram_config where id = 1;
  for r in
    select a.key, h.status_code, case when h.status_code = 200 then h.content::jsonb end as j
    from jsonb_each_text(coalesce(asked, '{}')) a left join net._http_response h on h.id = a.value::bigint
  loop
    if r.j is null then
      bad := bad || to_jsonb(r.key || ' ' || coalesce(r.status_code::text, 'no answer'));
    elsif r.key like 'runs%' then
      runs := runs || coalesce((select jsonb_agg(jsonb_build_object('id', x->'id', 'attempt', x->'run_attempt', 'name', x->'name', 'title', left(x->>'display_title', 150), 'url', x->'html_url'))
        from jsonb_array_elements(r.j->'workflow_runs') x where x->>'conclusion' in ('failure', 'timed_out', 'startup_failure')), '[]');
    elsif r.key = 'releases' then
      select coalesce(jsonb_agg(jsonb_build_object('id', x->'id', 'name', coalesce(nullif(x->>'name', ''), x->>'tag_name'), 'url', x->'html_url')), '[]') into releases from jsonb_array_elements(r.j) x;
    elsif r.key = 'commits' then
      select coalesce(jsonb_agg(jsonb_build_object('sha', x->'sha', 'at', x->'commit'->'committer'->'date', 'title', left(split_part(x->'commit'->>'message', E'\n', 1), 200))), '[]') into commits from jsonb_array_elements(r.j) x;
    end if;
  end loop;

  for q in select * from (values
    ('runs_site', 'rdtillary/ssbarena/actions/runs?status=completed&per_page=15'),
    ('runs_factory', 'rdtillary/voxtoon-factory-/actions/runs?status=completed&per_page=20'),
    ('releases', 'rdtillary/voxtoon-factory-/releases?per_page=15'),
    ('commits', 'rdtillary/ssbarena/commits?sha=main&per_page=10')) v(k, p)
  loop
    ids := ids || jsonb_build_object(q.k, net.http_get(
      url := 'https://api.github.com/repos/' || q.p, headers := '{"User-Agent": "site-reports"}'::jsonb, timeout_milliseconds := 20000));
  end loop;
  update public.telegram_config set github_requests = ids where id = 1;
  return jsonb_build_object('first', asked is null, 'runs', runs, 'releases', releases, 'commits', commits, 'errors', bad);
end $$;
revoke all on function public.telegram_github() from public, anon, authenticated;
grant execute on function public.telegram_github() to service_role;
