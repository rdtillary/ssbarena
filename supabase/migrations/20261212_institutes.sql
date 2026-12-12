-- B2B white-label coaching institute portal. Safe to run more than once.
-- Paste the whole file into Supabase -> SQL Editor -> New query -> Run.

create table if not exists public.institutes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  code text not null unique,                 -- prefix of student login IDs, e.g. VEER42
  logo_url text,
  primary_color text not null default '#f59e0b',
  secondary_color text not null default '#38bdf8',
  contact_person text,
  contact_phone text,
  sales_partner_name text,
  commission_percent numeric not null default 20 check (commission_percent between 0 and 100),
  is_active boolean not null default false,
  manage_token_hash text,                    -- private key of the coaching's own manage page
  next_seq int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.batches (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  batch_name text not null,
  duration_days int not null default 30 check (duration_days between 1 and 366),
  start_date date not null,
  end_date date not null,
  student_limit int not null check (student_limit between 1 and 1000),
  price_per_student numeric not null default 99,
  total_amount_paid numeric not null default 0,
  invite_code text not null unique,
  is_live boolean not null default false,    -- true once paid (or created by the founder)
  razorpay_subscription_id text unique,
  autopay_status text,
  created_at timestamptz not null default now()
);
create index if not exists batches_institute_idx on public.batches (institute_id);

create table if not exists public.institute_enrollments (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  batch_id uuid not null references public.batches(id) on delete cascade,
  user_id uuid unique references public.profiles(id) on delete set null,
  student_name text not null,
  student_email text,
  student_phone text,
  login_id text not null unique,
  granted_until timestamptz,                 -- the Pro end date this seat gave the user
  created_at timestamptz not null default now()
);
create index if not exists enrollments_batch_idx on public.institute_enrollments (batch_id);

create table if not exists public.institute_materials (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  title text not null,
  description text,
  file_url text,                             -- path in the private bucket, or an https link
  created_at timestamptz not null default now()
);

create table if not exists public.institute_payments (
  payment_id text primary key,
  institute_id uuid not null references public.institutes(id) on delete cascade,
  batch_id uuid references public.batches(id) on delete set null,
  amount numeric not null,
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists institute_id uuid references public.institutes(id) on delete set null;

-- No policies on purpose: only the server (service role) reads or writes these.
alter table public.institutes enable row level security;
alter table public.batches enable row level security;
alter table public.institute_enrollments enable row level security;
alter table public.institute_materials enable row level security;
alter table public.institute_payments enable row level security;

-- Takes one seat. Locks the batch so two people can never take the last seat.
create or replace function public.reserve_seat(p_batch uuid, p_name text, p_email text, p_phone text)
returns public.institute_enrollments
language plpgsql security definer set search_path = public as $$
declare
  b public.batches;
  seq int;
  pre text;
  row public.institute_enrollments;
begin
  select * into b from batches where id = p_batch for update;
  if not found then raise exception 'BATCH_NOT_FOUND'; end if;
  if (select count(*) from institute_enrollments where batch_id = p_batch) >= b.student_limit then
    raise exception 'BATCH_FULL';
  end if;
  update institutes set next_seq = next_seq + 1 where id = b.institute_id
    returning next_seq, code into seq, pre;
  insert into institute_enrollments (institute_id, batch_id, student_name, student_email, student_phone, login_id)
  values (b.institute_id, p_batch, p_name, p_email, p_phone,
          pre || '-' || lpad(seq::text, greatest(3, length(seq::text)), '0'))
  returning * into row;
  return row;
end $$;

-- Brings every student's Pro access in line with their batch. Never touches a
-- no-expiry pass, and never shortens Pro the student bought themselves.
create or replace function public.sync_batch_access(p_batch uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  b public.batches;
  e record;
  p record;
  until_at timestamptz;
  live boolean;
  new_end timestamptz;
begin
  select * into b from batches where id = p_batch;
  if not found then return; end if;
  until_at := ((b.end_date + 1)::timestamp) at time zone 'Asia/Kolkata';
  live := b.is_live
    and (select is_active from institutes where id = b.institute_id)
    and (now() at time zone 'Asia/Kolkata')::date between b.start_date and b.end_date;

  for e in select * from institute_enrollments where batch_id = p_batch and user_id is not null loop
    update profiles set institute_id = b.institute_id where id = e.user_id;
    select is_pro, pro_expires_at into p from profiles where id = e.user_id;
    continue when p.is_pro and p.pro_expires_at is null;

    if live then
      if p.pro_expires_at is null or p.pro_expires_at = e.granted_until then
        new_end := until_at;
      else
        new_end := greatest(p.pro_expires_at, until_at);
      end if;
      update profiles set is_pro = true, pro_expires_at = new_end where id = e.user_id;
      update institute_enrollments set granted_until = until_at where id = e.id;
    elsif e.granted_until is not null and p.pro_expires_at = e.granted_until then
      new_end := least(now(), e.granted_until);
      update profiles set pro_expires_at = new_end where id = e.user_id;
      update institute_enrollments set granted_until = new_end where id = e.id;
    end if;
  end loop;
end $$;

-- Removes a student from their institute and takes back the access it gave.
create or replace function public.remove_seat(p_enrollment uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare e public.institute_enrollments;
begin
  select * into e from institute_enrollments where id = p_enrollment;
  if not found then return; end if;
  if e.user_id is not null then
    update profiles set pro_expires_at = now()
      where id = e.user_id and pro_expires_at = e.granted_until;
    update profiles set institute_id = null where id = e.user_id;
  end if;
  delete from institute_enrollments where id = p_enrollment;
end $$;

-- Records one autopay charge exactly once. The first charge starts the batch,
-- every later charge adds another batch length.
create or replace function public.apply_institute_payment(p_batch uuid, p_payment text, p_amount numeric)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  b public.batches;
  today date := (now() at time zone 'Asia/Kolkata')::date;
  added int;
begin
  select * into b from batches where id = p_batch for update;
  if not found then return false; end if;
  insert into institute_payments (payment_id, institute_id, batch_id, amount)
    values (p_payment, b.institute_id, p_batch, p_amount)
    on conflict (payment_id) do nothing;
  get diagnostics added = row_count;
  if added = 0 then return false; end if;

  update batches set
    is_live = true,
    start_date = case when b.is_live then b.start_date else today end,
    end_date = case when b.is_live then greatest(b.end_date, today - 1) + b.duration_days
                    else today + b.duration_days - 1 end,
    total_amount_paid = b.total_amount_paid + p_amount
  where id = p_batch;
  update institutes set is_active = true where id = b.institute_id and not b.is_live;
  return true;
end $$;

revoke all on function public.reserve_seat(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.sync_batch_access(uuid) from public, anon, authenticated;
revoke all on function public.remove_seat(uuid) from public, anon, authenticated;
revoke all on function public.apply_institute_payment(uuid, text, numeric) from public, anon, authenticated;
grant execute on function public.reserve_seat(uuid, text, text, text) to service_role;
grant execute on function public.sync_batch_access(uuid) to service_role;
grant execute on function public.remove_seat(uuid) to service_role;
grant execute on function public.apply_institute_payment(uuid, text, numeric) to service_role;

-- Logos are public; study material is private (opened through short-lived links).
insert into storage.buckets (id, name, public) values ('institute-logos', 'institute-logos', true)
on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('institute-materials', 'institute-materials', false)
on conflict (id) do nothing;
drop policy if exists "Public read access for institute-logos" on storage.objects;
create policy "Public read access for institute-logos"
  on storage.objects for select using (bucket_id = 'institute-logos');
