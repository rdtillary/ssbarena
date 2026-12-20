-- ============================================================================
-- SSB Arena: Daily Current Affairs swipe cards (20 Dec 2026)
-- Paste this whole file into Supabase -> SQL Editor -> Run. Safe to run again.
--
-- What it sets up:
--   * ca_days / ca_items      : one row per day + its 15 cards (made at 5 AM IST, live at 6 AM IST)
--   * ca_saves                : cards a user swiped right (Saved section)
--   * ca_access               : each user's one free day (after that the set needs Pro)
--   * ca_quiz_attempts        : best daily quiz score per user
--   * pg_cron jobs            : call the site at 5:00 AM IST (and 5:30 AM retry) to build the day
--
-- Only the website server (service role) reads/writes these tables, so RLS is on with no
-- public policies: nobody can read Pro cards straight from the browser.
-- ============================================================================

create table if not exists public.ca_days (
  day          date primary key,                    -- IST date
  status       text not null default 'generating',  -- generating | ready | failed
  publish_at   timestamptz not null,                -- 6:00 AM IST of that day
  quiz         jsonb not null default '[]'::jsonb,  -- [{q, options[4], answer, explain}]
  item_count   int  not null default 0,
  error        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.ca_items (
  id            bigint generated always as identity primary key,
  day           date not null references public.ca_days(day) on delete cascade,
  position      int  not null,
  category      text not null,
  headline      text not null,
  points        jsonb not null default '[]'::jsonb, -- 3 short lines
  ssb_angle     text not null default '',
  image_url     text,
  image_credit  text,
  image_link    text,
  source_name   text,
  source_url    text,
  created_at    timestamptz not null default now()
);
create index if not exists ca_items_day_idx on public.ca_items (day, position);

create table if not exists public.ca_saves (
  user_id    uuid   not null references auth.users(id) on delete cascade,
  item_id    bigint not null references public.ca_items(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
create index if not exists ca_saves_user_idx on public.ca_saves (user_id, created_at desc);

create table if not exists public.ca_access (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  first_day  date not null,
  created_at timestamptz not null default now()
);

create table if not exists public.ca_quiz_attempts (
  user_id    uuid not null references auth.users(id) on delete cascade,
  day        date not null,
  score      int  not null,
  total      int  not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.ca_days          enable row level security;
alter table public.ca_items         enable row level security;
alter table public.ca_saves         enable row level security;
alter table public.ca_access        enable row level security;
alter table public.ca_quiz_attempts enable row level security;

-- ---------------------------------------------------------------------------
-- Daily automation (no manual step): Supabase calls the site, the site builds the set.
-- 23:30 UTC = 5:00 AM IST. 00:00 UTC = 5:30 AM IST (retry; does nothing if already made).
-- Cards become visible at 6:00 AM IST on their own (publish_at).
-- If your site moves to a custom domain, change the URL below and run this part again.
-- ---------------------------------------------------------------------------
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'ca-daily-5am-ist',
  '30 23 * * *',
  $$ select net.http_get(url := 'https://ssbarena.onrender.com/api/current-affairs/cron', timeout_milliseconds := 120000); $$
);

select cron.schedule(
  'ca-daily-retry-530am-ist',
  '0 0 * * *',
  $$ select net.http_get(url := 'https://ssbarena.onrender.com/api/current-affairs/cron', timeout_milliseconds := 120000); $$
);

-- Check the jobs:      select jobname, schedule from cron.job;
-- See recent runs:     select day, status, item_count, error from public.ca_days order by day desc limit 7;
