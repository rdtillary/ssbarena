-- ₹19 NDA 2 2027 guide: buyers (by Razorpay payment id) and their chat with the mentor.
-- Every buyer can chat with the mentor from the guide page. Safe to re-run.
create table if not exists public.guide_students (
  id bigserial primary key,
  payment_id text not null unique,
  name text,
  created_at timestamptz not null default now()
);

create table if not exists public.guide_messages (
  id bigserial primary key,
  payment_id text not null references public.guide_students(payment_id) on delete cascade,
  sender text not null check (sender in ('student', 'mentor')),
  body text not null check (char_length(body) between 1 and 1000),
  read_by_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists guide_messages_payment_idx on public.guide_messages (payment_id, created_at);

-- Only the server (service role) reads and writes these tables.
alter table public.guide_students enable row level security;
alter table public.guide_messages enable row level security;
