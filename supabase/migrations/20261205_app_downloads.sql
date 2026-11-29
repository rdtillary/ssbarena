-- APK download taps and app opens. Safe to re-run.
create table if not exists public.app_events (
  id bigserial primary key,
  kind text not null check (kind in ('download', 'app_open')),
  device_id text not null,
  created_at timestamptz not null default now()
);
create index if not exists app_events_kind_idx on public.app_events (kind, created_at);
alter table public.app_events enable row level security;
