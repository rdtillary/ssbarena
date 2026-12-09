-- Daily tasks, streaks, points, badges, the community page and the live activity feed.
-- Safe to re-run. Paste the whole file into Supabase -> SQL Editor and press Run.
--
-- Privacy: the public functions below never return an email, a phone number or a user id.
-- Names are masked by public.mask_name(). Users can hide themselves from the community
-- page and the feed in their profile (profiles.hide_from_community).

-- 1. Profile settings ----------------------------------------------------------------
alter table public.profiles add column if not exists avatar int;
alter table public.profiles add column if not exists hide_from_community boolean not null default false;

-- 2. Daily tasks -----------------------------------------------------------------------
create table if not exists public.daily_task_done (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  task text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day, task)
);
create index if not exists daily_task_done_created_idx on public.daily_task_done (created_at desc);

alter table public.daily_task_done enable row level security;
revoke insert, update, delete on public.daily_task_done from anon, authenticated;
grant select on public.daily_task_done to authenticated;
drop policy if exists "Users read own daily tasks" on public.daily_task_done;
create policy "Users read own daily tasks"
  on public.daily_task_done for select to authenticated
  using (auth.uid() = user_id);

-- Self-marked tasks. 'drill' is never self-marked: it is ticked when a test is saved.
-- Keep this list in step with lib/gamification.ts (DAILY_MINI_TASKS).
create or replace function public.complete_daily_task(p_task text)
returns int as $$
declare
  today date := (now() at time zone 'Asia/Kolkata')::date;
  done int;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if not (p_task = any (array[
    'physical', 'news', 'gk5', 'olq_note', 'speak2', 'srt3', 'wat5', 'posture',
    'read_editorial', 'self_intro', 'plan_tomorrow', 'map_drill', 'vocab5', 'breathing', 'oir_question'
  ])) then
    raise exception 'Unknown task';
  end if;
  insert into public.daily_task_done (user_id, day, task)
  select id, today, p_task from public.profiles where id = auth.uid()
  on conflict do nothing;
  insert into public.user_activity_days (user_id, day)
  select id, today from public.profiles where id = auth.uid()
  on conflict do nothing;
  select count(*) into done from public.daily_task_done where user_id = auth.uid() and day = today;
  return done;
end;
$$ language plpgsql security definer set search_path = public;

revoke execute on function public.complete_daily_task(text) from public, anon;
grant execute on function public.complete_daily_task(text) to authenticated;

-- Any saved test ticks today's "drill" task.
create or replace function public.tick_drill_task()
returns trigger as $$
declare
  at_time timestamptz := coalesce(
    case when tg_table_name = 'mock_attempts' then new.submitted_at end,
    new.created_at, now());
begin
  if new.user_id is not null then
    insert into public.daily_task_done (user_id, day, task, created_at)
    select id, (at_time at time zone 'Asia/Kolkata')::date, 'drill', at_time
    from public.profiles where id = new.user_id
    on conflict do nothing;
    insert into public.user_activity_days (user_id, day)
    select id, (at_time at time zone 'Asia/Kolkata')::date from public.profiles where id = new.user_id
    on conflict do nothing;
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public;

drop trigger if exists user_attempts_tick_drill on public.user_attempts;
create trigger user_attempts_tick_drill after insert on public.user_attempts
  for each row execute function public.tick_drill_task();

drop trigger if exists lecturette_attempts_tick_drill on public.lecturette_attempts;
create trigger lecturette_attempts_tick_drill after insert on public.lecturette_attempts
  for each row execute function public.tick_drill_task();

drop trigger if exists mock_attempts_tick_drill on public.mock_attempts;
create trigger mock_attempts_tick_drill after update of submitted_at on public.mock_attempts
  for each row when (old.submitted_at is null and new.submitted_at is not null)
  execute function public.tick_drill_task();

-- Back-fill the drill task for every past day a test was given.
insert into public.daily_task_done (user_id, day, task, created_at)
select user_id, (at_time at time zone 'Asia/Kolkata')::date, 'drill', min(at_time)
from (
  select user_id, created_at as at_time from public.user_attempts
  union all select user_id, created_at from public.lecturette_attempts
  union all select user_id, submitted_at from public.mock_attempts where submitted_at is not null
) t
where user_id in (select id from public.profiles)
group by user_id, (at_time at time zone 'Asia/Kolkata')::date
on conflict do nothing;

-- Days with a mock test count as active days too.
insert into public.user_activity_days (user_id, day)
select user_id, (submitted_at at time zone 'Asia/Kolkata')::date
from public.mock_attempts
where submitted_at is not null and user_id in (select id from public.profiles)
on conflict do nothing;

-- 3. Masked display name ----------------------------------------------------------------
-- Name if set, else first 4 digits of the phone + stars, else first 3 letters of the email + ***@domain.
create or replace function public.mask_name(p_name text, p_email text, p_phone text)
returns text as $$
declare
  n text := btrim(coalesce(p_name, ''));
  e text := lower(btrim(coalesce(p_email, '')));
  digits text;
begin
  if n <> '' and n !~ '@' and n !~ '\d{4,}' then
    return left(n, 28);
  end if;
  digits := regexp_replace(
    coalesce(nullif(p_phone, ''),
             case when e like '%@phone.ssbarena.onrender.com' then split_part(e, '@', 1) end,
             ''),
    '\D', '', 'g');
  if length(digits) >= 4 then
    return left(digits, 4) || '******';
  end if;
  if e like '%_@_%' then
    return left(split_part(e, '@', 1), 3) || '***@' || split_part(e, '@', 2);
  end if;
  return 'Cadet';
end;
$$ language plpgsql immutable;

-- 4. Community stats (one row per user) -------------------------------------------------
-- p_uid null: everyone who has not hidden themselves. p_uid set: only that user (hidden or not).
drop function if exists public.community_rows(uuid);
create function public.community_rows(p_uid uuid)
returns table (
  handle text, name text, avatar int, joined_at timestamptz, is_pro boolean,
  ppdt int, olq int, best_olq int, oir int, wat int, tat int, srt int, csss int, opam int,
  lecturette int, mock int, tasks int, physical int, full_days int,
  active_days int, best_streak int, current_streak int, last_active date
) as $$
  with p as (
    select id, created_at, full_name, email, phone, avatar,
           coalesce(is_pro, false) and (pro_expires_at is null or pro_expires_at > now()) as pro
    from public.profiles
    where (p_uid is null and not hide_from_community) or id = p_uid
  ),
  att as (
    select user_id,
      count(*) filter (where attempt_type = 'PPDT') as ppdt,
      count(olq_pct) as olq,
      max(olq_pct) as best_olq,
      count(*) filter (where attempt_type = 'OIR') as oir,
      count(*) filter (where attempt_type = 'WAT') as wat,
      count(*) filter (where attempt_type = 'TAT') as tat,
      count(*) filter (where attempt_type = 'SRT') as srt,
      count(*) filter (where attempt_type = 'CSSS') as csss,
      count(*) filter (where attempt_type = 'OPAM') as opam
    from (
      select a.user_id, a.attempt_type,
        (select round(avg(v.value::numeric)) from jsonb_each_text(
           case when jsonb_typeof(a.olq_report -> 'scores') = 'object' then a.olq_report -> 'scores' else '{}'::jsonb end) v
         where v.value ~ '^\d+(\.\d+)?$') as olq_pct
      from public.user_attempts a where a.user_id in (select id from p)
    ) x
    group by user_id
  ),
  lec as (select user_id, count(*) as n from public.lecturette_attempts where user_id in (select id from p) group by user_id),
  mock as (select user_id, count(*) as n from public.mock_attempts
           where submitted_at is not null and user_id in (select id from p) group by user_id),
  tday as (select user_id, day, count(*) as n, bool_or(task = 'physical') as phys
           from public.daily_task_done where user_id in (select id from p) group by user_id, day),
  tk as (select user_id, sum(least(n, 4)) as tasks, count(*) filter (where phys) as physical,
                count(*) filter (where n >= 4) as full_days
         from tday group by user_id),
  d as (select user_id, day, day - (row_number() over (partition by user_id order by day))::int as grp
        from public.user_activity_days where user_id in (select id from p)),
  runs as (select user_id, count(*) as len, max(day) as last from d group by user_id, grp),
  st as (select user_id, sum(len) as active, max(len) as best, max(last) as last,
                coalesce(max(len) filter (where last >= (now() at time zone 'Asia/Kolkata')::date - 1), 0) as cur
         from runs group by user_id)
  select left(md5('ssb-arena:' || p.id::text), 12),
         public.mask_name(p.full_name, p.email, p.phone),
         coalesce(p.avatar, abs(hashtext(p.id::text)) % 1000),
         p.created_at, p.pro,
         coalesce(att.ppdt, 0)::int, coalesce(att.olq, 0)::int, att.best_olq::int,
         coalesce(att.oir, 0)::int, coalesce(att.wat, 0)::int, coalesce(att.tat, 0)::int,
         coalesce(att.srt, 0)::int, coalesce(att.csss, 0)::int, coalesce(att.opam, 0)::int,
         coalesce(lec.n, 0)::int, coalesce(mock.n, 0)::int,
         coalesce(tk.tasks, 0)::int, coalesce(tk.physical, 0)::int, coalesce(tk.full_days, 0)::int,
         coalesce(st.active, 0)::int, coalesce(st.best, 0)::int, coalesce(st.cur, 0)::int, st.last
  from p
  left join att on att.user_id = p.id
  left join lec on lec.user_id = p.id
  left join mock on mock.user_id = p.id
  left join tk on tk.user_id = p.id
  left join st on st.user_id = p.id;
$$ language sql stable security definer set search_path = public;

revoke execute on function public.community_rows(uuid) from public, anon, authenticated;
grant execute on function public.community_rows(uuid) to service_role;

-- The signed-in user's own row (shown on their profile even when hidden).
drop function if exists public.my_community_row();
create function public.my_community_row()
returns table (
  handle text, name text, avatar int, joined_at timestamptz, is_pro boolean,
  ppdt int, olq int, best_olq int, oir int, wat int, tat int, srt int, csss int, opam int,
  lecturette int, mock int, tasks int, physical int, full_days int,
  active_days int, best_streak int, current_streak int, last_active date,
  hidden boolean
) as $$
  select r.*, (select hide_from_community from public.profiles where id = auth.uid())
  from public.community_rows(auth.uid()) r
  where auth.uid() is not null;
$$ language sql stable security definer set search_path = public;

revoke execute on function public.my_community_row() from public, anon;
grant execute on function public.my_community_row() to authenticated;

-- Avatar choice and "hide me" switch.
create or replace function public.set_community_prefs(p_avatar int, p_hidden boolean)
returns void as $$
  update public.profiles
  set avatar = case when p_avatar is null then avatar else abs(p_avatar) % 1000 end,
      hide_from_community = coalesce(p_hidden, hide_from_community)
  where id = auth.uid();
$$ language sql security definer set search_path = public;

revoke execute on function public.set_community_prefs(int, boolean) from public, anon;
grant execute on function public.set_community_prefs(int, boolean) to authenticated;

-- 5. Live feed: real events only, newest first -----------------------------------------
create index if not exists user_attempts_created_idx on public.user_attempts (created_at desc);
create index if not exists lecturette_attempts_created_idx on public.lecturette_attempts (created_at desc);
create index if not exists profiles_created_idx on public.profiles (created_at desc);

drop function if exists public.community_feed(int);
create function public.community_feed(p_limit int)
returns table (at timestamptz, kind text, detail text, name text, avatar int) as $$
  with ev as (
    (select user_id, created_at as at,
            case when attempt_type = 'PPDT' and olq_report ? 'scores' then 'olq'
                 when attempt_type = 'PPDT' then 'ppdt' else 'test' end as kind,
            case when attempt_type = 'PPDT' and olq_report ? 'scores' then (
                   select round(avg(v.value::numeric))::text from jsonb_each_text(
                     case when jsonb_typeof(olq_report -> 'scores') = 'object' then olq_report -> 'scores' else '{}'::jsonb end) v
                   where v.value ~ '^\d+(\.\d+)?$')
                 else attempt_type end as detail
     from public.user_attempts order by created_at desc limit 150)
    union all
    (select user_id, created_at, 'lecturette', null from public.lecturette_attempts
     where user_id is not null order by created_at desc limit 50)
    union all
    (select user_id, submitted_at, 'mock', null from public.mock_attempts
     where submitted_at is not null order by submitted_at desc limit 50)
    union all
    (select user_id, created_at, 'physical', null from public.daily_task_done
     where task = 'physical' order by created_at desc limit 50)
    union all
    (select user_id, max(created_at), 'all_tasks', null from public.daily_task_done
     group by user_id, day having count(*) >= 4 order by max(created_at) desc limit 50)
    union all
    (select id, created_at, 'joined', null from public.profiles order by created_at desc limit 80)
    union all
    (select user_id, created_at, 'pro', null from public.payment_orders
     where status = 'paid' and coalesce(plan, '') not like 'exam:%' order by created_at desc limit 30)
    union all
    (select user_id, min(created_at), 'pro', null from public.subscription_payments
     group by user_id, razorpay_subscription_id order by min(created_at) desc limit 30)
    union all
    (select user_id, coalesce(reviewed_at, created_at), 'pro', null from public.upi_payments
     where status = 'approved' order by coalesce(reviewed_at, created_at) desc limit 30)
  )
  select ev.at, ev.kind, ev.detail,
         public.mask_name(p.full_name, p.email, p.phone),
         coalesce(p.avatar, abs(hashtext(p.id::text)) % 1000)
  from ev join public.profiles p on p.id = ev.user_id
  where not p.hide_from_community and ev.at is not null
  order by ev.at desc
  limit least(greatest(coalesce(p_limit, 40), 1), 100);
$$ language sql stable security definer set search_path = public;

revoke execute on function public.community_feed(int) from public, anon, authenticated;
grant execute on function public.community_feed(int) to service_role;
