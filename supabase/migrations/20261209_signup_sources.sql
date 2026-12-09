-- Where each new account came from (Instagram bio, ManyChat DM, reel...), for the admin
-- Analytics "Campaign links" table. Safe to re-run.
create table if not exists public.signup_sources (
  user_id uuid primary key references auth.users (id) on delete cascade,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  first_seen_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists signup_sources_created_idx on public.signup_sources (created_at);
alter table public.signup_sources enable row level security;
-- No policies: only the server (service role) can read or write.
