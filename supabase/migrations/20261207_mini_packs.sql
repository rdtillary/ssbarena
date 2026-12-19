-- Mini packs (English Fluency Pack, Rs 49). Safe to re-run.
create table if not exists public.pack_purchases (
  user_id uuid not null references public.profiles(id) on delete cascade,
  pack_id text not null,
  razorpay_order_id text,
  amount_paise integer,
  created_at timestamptz not null default now(),
  primary key (user_id, pack_id)
);

create table if not exists public.pack_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  pack_id text not null,
  day int not null check (day between 1 and 365),
  completed_at timestamptz not null default now(),
  primary key (user_id, pack_id, day)
);

alter table public.pack_purchases enable row level security;
alter table public.pack_progress enable row level security;

-- Users can read their own rows. All writes go through the server (service role).
drop policy if exists "Users read own pack purchases" on public.pack_purchases;
create policy "Users read own pack purchases"
  on public.pack_purchases for select using (auth.uid() = user_id);

drop policy if exists "Users read own pack progress" on public.pack_progress;
create policy "Users read own pack progress"
  on public.pack_progress for select using (auth.uid() = user_id);
