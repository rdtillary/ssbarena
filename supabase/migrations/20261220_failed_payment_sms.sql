-- Log of Fast2SMS messages sent when a Razorpay payment fails (stops repeats).
create table if not exists public.failed_payment_sms (
  payment_id text primary key,
  phone text not null,
  user_id uuid,
  amount integer,
  ok boolean not null default false,
  reply text,
  sent_at timestamptz not null default now()
);
create index if not exists failed_payment_sms_phone_idx on public.failed_payment_sms (phone, sent_at desc);
alter table public.failed_payment_sms enable row level security;
