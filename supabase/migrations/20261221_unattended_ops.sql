-- Running unattended (21 Dec 2026): uptime heartbeats, error log, daily AI cap, backups.
-- All tables are service-role only (RLS on, no policies).

-- Heartbeat written by /api/health?ping=cron every 10 minutes (Supabase pg_cron below).
-- Also keeps the free Render service awake and the free Supabase project from pausing.
create table if not exists public.uptime_beats (
  at timestamptz primary key default date_trunc('minute', now()),
  ms int
);

-- Server and browser errors, grouped per day by a fingerprint of the message.
create table if not exists public.app_errors (
  day date not null default (now() at time zone 'Asia/Kolkata')::date,
  fingerprint text not null,
  source text not null default 'server',
  message text not null,
  count int not null default 1,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (day, fingerprint)
);

create or replace function public.log_app_error(p_fingerprint text, p_source text, p_message text, p_count int default 1)
returns void language sql security definer set search_path = public as $$
  insert into public.app_errors (fingerprint, source, message, count)
  values (p_fingerprint, p_source, left(p_message, 1000), greatest(p_count, 1))
  on conflict (day, fingerprint)
  do update set count = public.app_errors.count + excluded.count, last_seen = now();
$$;

-- Daily AI use per user (or per IP for guests), IST day.
create table if not exists public.ai_usage (
  day date not null default (now() at time zone 'Asia/Kolkata')::date,
  who text not null,
  count int not null default 0,
  primary key (day, who)
);

create or replace function public.ai_usage_bump(p_who text)
returns int language sql security definer set search_path = public as $$
  insert into public.ai_usage (who, count) values (p_who, 1)
  on conflict (day, who) do update set count = public.ai_usage.count + 1
  returning count;
$$;

-- Nightly backups to the private recordings bucket (Backblaze B2).
create table if not exists public.backup_runs (
  id bigserial primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running',
  file text,
  bytes bigint,
  tables int,
  rows bigint,
  error text
);

-- Whole table as JSON, for the backup job. Service role only.
create or replace function public.backup_table_json(p_schema text, p_table text)
returns json language plpgsql security definer set search_path = public as $$
declare r json;
begin
  if p_schema not in ('public', 'auth') then raise exception 'schema not allowed'; end if;
  execute format('select coalesce(json_agg(t), ''[]''::json) from %I.%I t', p_schema, p_table) into r;
  return r;
end $$;

create or replace function public.backup_table_list()
returns table (schema_name text, table_name text) language sql security definer set search_path = public as $$
  select table_schema::text, table_name::text from information_schema.tables
  where table_type = 'BASE TABLE'
    and (table_schema = 'public' or (table_schema = 'auth' and table_name in ('users', 'identities')))
  order by 1, 2;
$$;

-- Numbers for the daily health report.
create or replace function public.ops_stats()
returns json language sql security definer set search_path = public, storage as $$
  select json_build_object(
    'db_bytes', pg_database_size(current_database()),
    'storage_bytes', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects),
    'beats_24h', (select count(*) from public.uptime_beats where at > now() - interval '24 hours'),
    'last_beat', (select max(at) from public.uptime_beats),
    'first_beat', (select min(at) from public.uptime_beats),
    'errors_24h', (select coalesce(sum(count), 0) from public.app_errors where last_seen > now() - interval '24 hours'),
    'top_errors', (select coalesce(json_agg(e), '[]'::json) from (
        select source, left(message, 160) message, count from public.app_errors
        where last_seen > now() - interval '24 hours' order by count desc limit 5) e),
    'ai_calls_today', (select coalesce(sum(count), 0) from public.ai_usage where day = (now() at time zone 'Asia/Kolkata')::date),
    'ai_capped_today', (select count(*) from public.ai_usage where day = (now() at time zone 'Asia/Kolkata')::date and count >= 10),
    'last_backup', (select row_to_json(b) from (select started_at, finished_at, status, file, bytes, tables, rows, error
        from public.backup_runs order by id desc limit 1) b),
    'ca_today', (select row_to_json(c) from (select day, status, item_count from public.ca_days order by day desc limit 1) c),
    'cron_failures_24h', (select count(*) from cron.job_run_details where status = 'failed' and start_time > now() - interval '24 hours')
  );
$$;

alter table public.uptime_beats enable row level security;
alter table public.app_errors   enable row level security;
alter table public.ai_usage     enable row level security;
alter table public.backup_runs  enable row level security;

revoke all on function public.log_app_error(text, text, text, int) from public, anon, authenticated;
revoke all on function public.ai_usage_bump(text) from public, anon, authenticated;
revoke all on function public.backup_table_json(text, text) from public, anon, authenticated;
revoke all on function public.backup_table_list() from public, anon, authenticated;
revoke all on function public.ops_stats() from public, anon, authenticated;
grant execute on function public.log_app_error(text, text, text, int) to service_role;
grant execute on function public.ai_usage_bump(text) to service_role;
grant execute on function public.backup_table_json(text, text) to service_role;
grant execute on function public.backup_table_list() to service_role;
grant execute on function public.ops_stats() to service_role;

-- ---------------------------------------------------------------------------
-- Schedules (pg_cron + pg_net). Change the URL if the site moves to a custom domain.
-- The backup job needs ?key=<OPS_SECRET from Render>; it is set when the job is created
-- (not stored in this file, which is public).
-- ---------------------------------------------------------------------------
-- every 10 min: heartbeat (keeps Render awake, records uptime)
-- select cron.schedule('uptime-ping-10min', '*/10 * * * *',
--   $$ select net.http_get(url := 'https://ssbarena.onrender.com/api/health?ping=cron', timeout_milliseconds := 60000); $$);
-- 21:00 UTC = 2:30 AM IST: backup
-- select cron.schedule('db-backup-nightly', '0 21 * * *',
--   $$ select net.http_get(url := 'https://ssbarena.onrender.com/api/ops/backup?key=<OPS_SECRET>', timeout_milliseconds := 30000); $$);
-- daily cleanup of old rows
-- select cron.schedule('ops-cleanup-daily', '15 21 * * *', $$
--   delete from public.uptime_beats where at < now() - interval '60 days';
--   delete from public.app_errors where day < current_date - 60;
--   delete from public.ai_usage where day < current_date - 30;
--   delete from public.backup_runs where started_at < now() - interval '120 days';
-- $$);
