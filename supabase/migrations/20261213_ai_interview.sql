-- AI mock SSB personal interview. Safe to re-run.
create table if not exists public.interview_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  piq jsonb not null default '{}'::jsonb,
  questions jsonb not null default '[]'::jsonb,
  answers jsonb,
  report jsonb,
  overall int,
  status text not null default 'started',
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists interview_user_idx on public.interview_attempts (user_id, created_at desc);

alter table public.interview_attempts enable row level security;
drop policy if exists "Users read own interviews" on public.interview_attempts;
create policy "Users read own interviews"
  on public.interview_attempts for select
  using (auth.uid() = user_id);
-- Writes happen only on the server (service role).
