-- Collaboration requests from the /collaborate form. Only the server (service role) reads or writes them.
create table if not exists public.collab_requests (
  id bigint generated always as identity primary key,
  name text not null,
  brand text not null,
  contact text not null,
  link text,
  kind text not null,
  budget text,
  message text not null,
  source text,
  created_at timestamptz not null default now()
);
create index if not exists collab_requests_created on public.collab_requests (created_at desc);
alter table public.collab_requests enable row level security;
revoke all on public.collab_requests from anon, authenticated;
