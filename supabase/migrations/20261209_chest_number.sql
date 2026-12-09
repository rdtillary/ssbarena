-- SSB chest numbers: every member gets a unique number in sign-up order (1, 2, 3, ...).
-- Also stores which earned writings a member has hidden and their layout shuffle.
-- Safe to run more than once.

alter table public.profiles add column if not exists chest_no int;
alter table public.profiles add column if not exists chest_hidden text[] not null default '{}';
alter table public.profiles add column if not exists chest_seed int not null default 0;

-- Number existing members by when they joined.
with base as (
  select coalesce(max(chest_no), 0) as m from public.profiles
), numbered as (
  select id, row_number() over (order by created_at nulls last, id) as n
  from public.profiles
  where chest_no is null
)
update public.profiles p
set chest_no = base.m + numbered.n
from numbered, base
where p.id = numbered.id;

-- New members take the next number automatically.
create sequence if not exists public.profiles_chest_no_seq;
select setval('public.profiles_chest_no_seq', coalesce((select max(chest_no) from public.profiles), 0) + 1, false);
alter table public.profiles alter column chest_no set default nextval('public.profiles_chest_no_seq');
create unique index if not exists profiles_chest_no_key on public.profiles (chest_no);

-- A member can change their writings, never their number.
create or replace function public.keep_chest_no()
returns trigger
language plpgsql
as $$
begin
  if old.chest_no is not null then
    new.chest_no := old.chest_no;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_keep_chest_no on public.profiles;
create trigger profiles_keep_chest_no
  before update of chest_no on public.profiles
  for each row execute function public.keep_chest_no();
