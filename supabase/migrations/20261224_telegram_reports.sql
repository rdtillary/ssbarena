-- Telegram reports (24 Dec 2026). The website sends them (lib/telegram-reports.ts), started every
-- 2 minutes by Supabase pg_cron. "Site is down" is sent from here, because the website can't.
-- Service-role only: RLS on, no policies. The bot token is typed on /admin/telegram.
create table if not exists public.telegram_config (
  id int primary key default 1 check (id = 1),
  bot_token text,
  bot_username text,
  chat_id text,
  chat_title text,
  show_details boolean not null default false,
  paused boolean not null default false,
  connected_at timestamptz,
  last_tick_at timestamptz,
  last_error text,
  down_since timestamptz,
  state jsonb not null default '{}'::jsonb
);
insert into public.telegram_config (id) values (1) on conflict do nothing;

-- One row per event ever seen (the key stops repeats). sent_at null = waiting to be sent.
create table if not exists public.telegram_outbox (
  key text primary key,
  kind text not null,
  body text,
  silent boolean not null default false,
  skipped boolean not null default false,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists telegram_outbox_waiting on public.telegram_outbox (created_at) where sent_at is null;
create index if not exists telegram_outbox_created on public.telegram_outbox (created_at);

alter table public.telegram_config enable row level security;
alter table public.telegram_outbox enable row level security;
revoke all on public.telegram_config, public.telegram_outbox from anon, authenticated;

create or replace function public.telegram_watchdog()
returns void language plpgsql security definer set search_path = public, net as $$
declare
  c public.telegram_config;
  beat timestamptz;
  bad text;
  msg text;
begin
  select * into c from public.telegram_config where id = 1;
  if c.bot_token is null or c.chat_id is null or c.paused then return; end if;
  select max(at) into beat from public.uptime_beats;
  if beat < now() - interval '25 minutes' then
    bad := format(E'🔴 <b>SSB Arena is DOWN</b>\nNo answer since %s IST. Check the Render dashboard.',
      to_char(beat at time zone 'Asia/Kolkata', 'DD Mon, HH12:MI AM'));
  elsif greatest(c.last_tick_at, c.connected_at) < now() - interval '40 minutes' then
    bad := E'🟠 <b>Reports have stopped</b>\nThe website is up, but its Telegram reporter has not run for 40 minutes.';
  end if;

  if bad is not null and c.down_since is null then
    msg := bad;
    update public.telegram_config set down_since = coalesce(beat, now()) where id = 1;
  elsif bad is null and c.down_since is not null then
    msg := format(E'🟢 <b>SSB Arena is working again</b>\nIt was down for about %s minutes.',
      round(extract(epoch from now() - c.down_since) / 60));
    update public.telegram_config set down_since = null where id = 1;
  end if;
  if msg is not null then
    perform net.http_post(
      url := 'https://api.telegram.org/bot' || c.bot_token || '/sendMessage',
      body := jsonb_build_object('chat_id', c.chat_id, 'text', msg, 'parse_mode', 'HTML'));
  end if;
end $$;
revoke all on function public.telegram_watchdog() from public, anon, authenticated;

-- Schedules. The reporter needs the same OPS_SECRET as the nightly backup job, so it is copied
-- from that job and never written in this (public) file.
select cron.schedule('telegram-watchdog-5min', '*/5 * * * *', 'select public.telegram_watchdog();');
select cron.schedule('telegram-reports-2min', '*/2 * * * *', format(
  $c$ select net.http_get(url := 'https://ssbarena.onrender.com/api/ops/telegram?key=%s', timeout_milliseconds := 30000); $c$,
  substring(command from 'key=([^''&]+)')))
from cron.job where jobname = 'db-backup-nightly';
