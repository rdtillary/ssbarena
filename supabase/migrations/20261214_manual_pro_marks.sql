-- Pro users who paid rd directly (UPI / cash), or were given Pro free. Used by the admin
-- Revenue page so Pro counts and earnings are right. Safe to re-run.
create table if not exists public.manual_pro_marks (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  paid boolean not null,
  amount_inr numeric not null default 0,
  paid_on date,
  note text,
  updated_at timestamptz not null default now()
);
alter table public.manual_pro_marks enable row level security;
revoke all on public.manual_pro_marks from anon, authenticated;
-- No policies: only the server (service role) reads or writes it.
