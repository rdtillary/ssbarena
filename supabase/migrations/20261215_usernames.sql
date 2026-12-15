-- Unique usernames for every member, editable from the profile page (with the name).
-- Safe to re-run. Paste the whole file into Supabase -> SQL Editor and press Run.
--
-- Rules: 3-20 characters, lowercase letters, digits and _, starting with a letter.
-- New and existing members get one made from their name + 4 digits (e.g. rahul_sharma4821).
-- A name that is really a phone number or email never goes into a username: those get cadet4821.
-- Usernames are public (shown on /community as @username). Phone and email stay private.

alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists username_changed_at timestamptz;

-- 1. Helpers --------------------------------------------------------------------------
create or replace function public.is_reserved_username(p text)
returns boolean as $$
  select lower(coalesce(p, '')) ~ '^(admin|administrator|root|support|help|official|ssbarena|ssb_arena|arena|staff|team|moderator|mod|system|null|undefined|me|you|profile|community|login|signup|pro|lalit)$'
      or lower(coalesce(p, '')) ~ '^(ssb_?arena|admin)';
$$ language sql immutable;

-- Name -> "rahul_sharma" (letters only, whole words, max 14). Empty when the name is a phone/email or too short.
create or replace function public.username_base(p_name text)
returns text as $$
declare
  n text := lower(btrim(coalesce(p_name, '')));
  w text;
  b text := '';
begin
  if n ~ '@' or n ~ '\d{4,}' then return ''; end if;
  foreach w in array regexp_split_to_array(regexp_replace(n, '[^a-z]+', ' ', 'g'), ' ') loop
    continue when w = '';
    if b = '' then
      b := left(w, 14);
    elsif length(b) + 1 + length(w) <= 14 then
      b := b || '_' || w;
    else
      exit;
    end if;
  end loop;
  if length(b) < 3 then return ''; end if;
  return b;
end;
$$ language plpgsql immutable;

-- A free username for this name. Tries a 4-digit suffix first, then longer ones.
create or replace function public.make_username(p_name text)
returns text as $$
declare
  b text := coalesce(nullif(public.username_base(p_name), ''), 'cadet');
  cand text;
  i int;
begin
  if public.is_reserved_username(b) then b := 'cadet'; end if;
  for i in 1..40 loop
    cand := b || case when i <= 25 then (1000 + floor(random() * 9000))::int::text
                      else (100000 + floor(random() * 900000))::int::text end;
    if not exists (select 1 from public.profiles where username = cand) then
      return cand;
    end if;
  end loop;
  return 'cadet' || replace(gen_random_uuid()::text, '-', '')::text;
end;
$$ language plpgsql volatile set search_path = public;

-- 2. Give every existing member one ------------------------------------------------------
do $$
declare r record;
begin
  for r in select id, full_name from public.profiles where username is null order by created_at nulls last, id loop
    update public.profiles set username = public.make_username(r.full_name) where id = r.id;
  end loop;
end $$;

create unique index if not exists profiles_username_key on public.profiles (username);

alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format
  check (username is null or username ~ '^[a-z][a-z0-9_]{2,19}$' or username ~ '^cadet[0-9a-f]{32}$');

-- 3. New members get one automatically -----------------------------------------------------
-- Runs after the profile row is made, and never blocks a sign-up.
create or replace function public.assign_username()
returns trigger as $$
declare i int;
begin
  if new.username is not null then return null; end if;
  for i in 1..5 loop
    begin
      update public.profiles set username = public.make_username(new.full_name)
      where id = new.id and username is null;
      return null;
    exception when unique_violation then
      null; -- someone took it a moment ago: try another
    end;
  end loop;
  return null;
exception when others then
  return null;
end;
$$ language plpgsql security definer set search_path = public;

drop trigger if exists profiles_assign_username on public.profiles;
create trigger profiles_assign_username
  after insert on public.profiles
  for each row execute function public.assign_username();

-- Phone sign-ups start as cadetNNNN. When they first add a real name, and have never picked
-- a username themselves, give them one from that name.
create or replace function public.refresh_auto_username()
returns trigger as $$
declare b text;
begin
  if new.username_changed_at is null
     and coalesce(new.username, '') ~ '^cadet'
     and new.full_name is distinct from old.full_name then
    b := public.username_base(new.full_name);
    if b <> '' and not public.is_reserved_username(b) then
      new.username := public.make_username(new.full_name);
    end if;
  end if;
  return new;
end;
$$ language plpgsql set search_path = public;

drop trigger if exists profiles_refresh_auto_username on public.profiles;
create trigger profiles_refresh_auto_username
  before update of full_name on public.profiles
  for each row execute function public.refresh_auto_username();

-- 4. Profile page: check a username, save name + username -----------------------------------
-- Members cannot write the username column directly (only the columns granted in
-- 20261203_lifetime_pass.sql), so every change goes through these checks.
create or replace function public.username_available(p_username text)
returns text as $$
declare
  u text := lower(btrim(coalesce(p_username, '')));
begin
  u := ltrim(u, '@');
  if u !~ '^[a-z][a-z0-9_]{2,19}$' then
    return 'Use 3-20 letters, numbers or _, starting with a letter.';
  end if;
  if public.is_reserved_username(u) then return 'That username is reserved.'; end if;
  if exists (select 1 from public.profiles where username = u and id <> auth.uid()) then
    return 'That username is taken.';
  end if;
  return 'ok';
end;
$$ language plpgsql stable security definer set search_path = public;

revoke execute on function public.username_available(text) from public, anon;
grant execute on function public.username_available(text) to authenticated;

create or replace function public.update_my_profile(p_full_name text, p_username text)
returns table (full_name text, username text) as $$
declare
  n text := regexp_replace(btrim(coalesce(p_full_name, '')), '\s+', ' ', 'g');
  u text := ltrim(lower(btrim(coalesce(p_username, ''))), '@');
  msg text;
  cur text;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if length(n) < 2 or length(n) > 40 then
    raise exception 'Name should be 2-40 characters.';
  end if;
  select p.username into cur from public.profiles p where p.id = auth.uid();
  if u is distinct from cur then
    msg := public.username_available(u);
    if msg <> 'ok' then raise exception '%', msg; end if;
  end if;
  begin
    update public.profiles p
    set full_name = n,
        username = u,
        username_changed_at = case when u is distinct from cur then now() else p.username_changed_at end
    where p.id = auth.uid();
  exception when unique_violation then
    raise exception 'That username is taken.';
  end;
  return query select p.full_name, p.username from public.profiles p where p.id = auth.uid();
end;
$$ language plpgsql security definer set search_path = public;

revoke execute on function public.update_my_profile(text, text) from public, anon;
grant execute on function public.update_my_profile(text, text) to authenticated;

-- 5. Community: the handle is now @username (same columns as before) -------------------------
create or replace function public.community_rows(p_uid uuid)
returns table (
  handle text, name text, avatar int, joined_at timestamptz, is_pro boolean,
  ppdt int, olq int, best_olq int, oir int, wat int, tat int, srt int, csss int, opam int,
  lecturette int, mock int, tasks int, physical int, full_days int,
  active_days int, best_streak int, current_streak int, last_active date
) as $$
  with p as (
    select id, created_at, full_name, email, phone, avatar, username,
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
  select coalesce('@' || p.username, left(md5('ssb-arena:' || p.id::text), 12)),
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
