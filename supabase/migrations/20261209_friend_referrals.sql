-- Refer a friend: both get 7 days of Pro once the friend finishes a first drill. Safe to re-run.
-- Paste the whole file into Supabase -> SQL Editor and press Run.
--
-- Rules
--  * Every user gets a 6-character invite code (link: /join/<CODE>), made the first time they open the card.
--  * Only accounts created in the last 3 days can be linked to a friend, once, and never to themselves
--    (same account, same email, or the same Gmail with dots / +tags).
--  * At most 2 friends from the same network (IP) per inviter count.
--  * The reward is given when the friend saves their first drill (any PPDT, OIR, WAT, SRT, TAT,
--    custom test or Lecturette). The friend always gets 7 days; the inviter gets 7 days for at most
--    3 friends a month (India time). Lifetime users keep Lifetime; nothing is shortened.

alter table public.profiles add column if not exists invite_code text;
create unique index if not exists profiles_invite_code_key on public.profiles (invite_code);

create table if not exists public.friend_referrals (
  referred_id uuid primary key references public.profiles(id) on delete cascade,
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  ip_hash text,
  created_at timestamptz not null default now(),
  rewarded_at timestamptz,
  referrer_rewarded boolean not null default false,
  check (referred_id <> referrer_id)
);
create index if not exists friend_referrals_referrer_idx on public.friend_referrals (referrer_id, rewarded_at);

alter table public.friend_referrals enable row level security;
revoke all on public.friend_referrals from anon, authenticated;

-- Email used for the self-referral check: lower case, no +tag, and no dots for Gmail.
create or replace function public.normalized_email(e text)
returns text as $$
  select case
    when e is null then null
    when split_part(lower(e), '@', 2) in ('gmail.com', 'googlemail.com')
      then replace(split_part(split_part(lower(e), '@', 1), '+', 1), '.', '') || '@gmail.com'
    else split_part(split_part(lower(e), '@', 1), '+', 1) || '@' || split_part(lower(e), '@', 2)
  end;
$$ language sql immutable;

-- Adds days of Pro without ever shortening it. Lifetime (Pro with no end date) is left alone.
create or replace function public.extend_pro_days(p_user uuid, p_days integer)
returns void as $$
  update public.profiles
  set is_pro = true,
      pro_expires_at = greatest(coalesce(pro_expires_at, now()), now()) + make_interval(days => p_days)
  where id = p_user
    and not (coalesce(is_pro, false) and pro_expires_at is null);
$$ language sql security definer set search_path = public;
revoke execute on function public.extend_pro_days(uuid, integer) from public, anon, authenticated;

-- The signed-in user's code (made on first call) and their referral numbers.
create or replace function public.my_referral_summary()
returns json as $$
declare
  uid uuid := auth.uid();
  code text;
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  i integer;
  month_start timestamptz := date_trunc('month', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
  mine public.friend_referrals;
begin
  if uid is null then
    return null;
  end if;
  select invite_code into code from public.profiles where id = uid;
  if not found then
    return null;
  end if;
  while code is null loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    begin
      update public.profiles set invite_code = code where id = uid;
    exception when unique_violation then
      code := null;
    end;
  end loop;

  select * into mine from public.friend_referrals where referred_id = uid;

  return json_build_object(
    'code', code,
    'joined', (select count(*) from public.friend_referrals where referrer_id = uid),
    'rewarded', (select count(*) from public.friend_referrals where referrer_id = uid and rewarded_at is not null),
    'days_earned', 7 * (select count(*) from public.friend_referrals where referrer_id = uid and referrer_rewarded),
    'this_month', (select count(*) from public.friend_referrals
                   where referrer_id = uid and referrer_rewarded and rewarded_at >= month_start),
    'monthly_cap', 3,
    'reward_days', 7,
    'invited', case when mine.referred_id is null then null
                    else json_build_object('rewarded', mine.rewarded_at is not null) end,
    'can_enter_code', mine.referred_id is null
      and (select created_at from auth.users where id = uid) > now() - interval '3 days'
  );
end;
$$ language plpgsql security definer set search_path = public;
revoke execute on function public.my_referral_summary() from public, anon;
grant execute on function public.my_referral_summary() to authenticated;

-- Links a new account to the friend who invited it. Called by the server only.
-- Returns 'ok' or the reason it was refused.
create or replace function public.claim_friend_invite(p_user uuid, p_code text, p_ip_hash text)
returns text as $$
declare
  ref_id uuid;
  ref_email text;
  me_email text;
  me_created timestamptz;
begin
  select id, email into ref_id, ref_email
  from public.profiles where invite_code = upper(trim(p_code));
  if ref_id is null then return 'unknown_code'; end if;
  if ref_id = p_user then return 'self'; end if;

  select u.created_at, coalesce(p.email, u.email) into me_created, me_email
  from auth.users u left join public.profiles p on p.id = u.id where u.id = p_user;
  if me_created is null then return 'no_account'; end if;
  if me_created < now() - interval '3 days' then return 'too_old'; end if;
  if public.normalized_email(me_email) = public.normalized_email(ref_email) then return 'self'; end if;
  if exists (select 1 from public.friend_referrals where referred_id = p_user) then return 'already'; end if;
  if exists (select 1 from public.friend_referrals where referred_id = ref_id and referrer_id = p_user) then
    return 'mutual';
  end if;
  if p_ip_hash is not null and (
    select count(*) from public.friend_referrals where referrer_id = ref_id and ip_hash = p_ip_hash
  ) >= 2 then
    return 'network_limit';
  end if;

  insert into public.friend_referrals (referred_id, referrer_id, ip_hash)
  values (p_user, ref_id, p_ip_hash)
  on conflict (referred_id) do nothing;
  if not found then return 'already'; end if;

  -- Friend already finished a drill (e.g. typed the code later): reward now.
  if exists (select 1 from public.user_attempts where user_id = p_user)
     or exists (select 1 from public.lecturette_attempts where user_id = p_user) then
    perform public.reward_friend_referral(p_user);
  end if;
  return 'ok';
end;
$$ language plpgsql security definer set search_path = public;

-- Gives both sides their days, once, on the friend's first drill.
create or replace function public.reward_friend_referral(p_user uuid)
returns void as $$
declare
  r public.friend_referrals;
  month_start timestamptz := date_trunc('month', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
  used integer;
begin
  select * into r from public.friend_referrals
  where referred_id = p_user and rewarded_at is null
  for update;
  if not found then return; end if;

  perform pg_advisory_xact_lock(hashtext('friend_ref:' || r.referrer_id::text));
  select count(*) into used from public.friend_referrals
  where referrer_id = r.referrer_id and referrer_rewarded and rewarded_at >= month_start;

  perform public.extend_pro_days(p_user, 7);
  if used < 3 then
    perform public.extend_pro_days(r.referrer_id, 7);
  end if;

  update public.friend_referrals
  set rewarded_at = now(), referrer_rewarded = (used < 3)
  where referred_id = p_user;
end;
$$ language plpgsql security definer set search_path = public;

revoke execute on function public.claim_friend_invite(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.reward_friend_referral(uuid) from public, anon, authenticated;
grant execute on function public.claim_friend_invite(uuid, text, text) to service_role;

-- Runs after every saved drill; does nothing unless the user has an unrewarded invite.
create or replace function public.friend_referral_on_attempt()
returns trigger as $$
begin
  if exists (select 1 from public.friend_referrals where referred_id = new.user_id and rewarded_at is null) then
    perform public.reward_friend_referral(new.user_id);
  end if;
  return new;
exception when others then
  raise warning 'friend referral reward failed for %: %', new.user_id, sqlerrm;
  return new; -- a referral problem must never stop a drill from saving
end;
$$ language plpgsql security definer set search_path = public;

drop trigger if exists user_attempts_friend_referral on public.user_attempts;
create trigger user_attempts_friend_referral
  after insert on public.user_attempts
  for each row execute function public.friend_referral_on_attempt();

drop trigger if exists lecturette_attempts_friend_referral on public.lecturette_attempts;
create trigger lecturette_attempts_friend_referral
  after insert on public.lecturette_attempts
  for each row execute function public.friend_referral_on_attempt();

-- Who invited whom (open "friend_referral_report" in the Table Editor any time).
create or replace view public.friend_referral_report
with (security_invoker = true) as
select f.created_at, f.rewarded_at, f.referrer_rewarded,
       inviter.email as inviter_email, friend.email as friend_email, f.ip_hash
from public.friend_referrals f
join public.profiles inviter on inviter.id = f.referrer_id
join public.profiles friend on friend.id = f.referred_id
order by f.created_at desc;
revoke all on public.friend_referral_report from anon, authenticated;
