-- WhatsApp reminders already sent (lib/reminders.ts). One row per reminder, so none goes out twice.
create table if not exists public.reminders_sent (
  key text primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  ok boolean,
  reply text,
  sent_at timestamptz not null default now()
);
alter table public.reminders_sent enable row level security;
revoke all on public.reminders_sent from anon, authenticated;
