-- T-shirt shop (26 Dec 2026). Only the server (service role) reads or writes these tables.
create table if not exists public.shop_settings (
  id int primary key default 1 check (id = 1),
  open boolean not null default false,
  mode text not null default 'sandbox' check (mode in ('sandbox', 'live')),
  skus jsonb not null default '{}'::jsonb,
  delivery_inr int not null default 50 check (delivery_inr between 0 and 500),
  updated_at timestamptz not null default now()
);
insert into public.shop_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.shop_orders (
  order_no text primary key,
  user_id uuid references auth.users (id) on delete set null,
  status text not null default 'created' check (status in ('created', 'paid', 'delivered', 'cancelled', 'refunded')),
  items jsonb not null,
  subtotal_inr int not null,
  delivery_inr int not null,
  total_inr int not null,
  name text not null,
  phone text not null,
  email text not null,
  address text not null,
  city text not null,
  state text not null,
  pincode text not null,
  razorpay_order_id text not null unique,
  razorpay_payment_id text,
  paid_at timestamptz,
  qikink_state text check (qikink_state in ('waiting', 'sending', 'sent', 'error')),
  qikink_order_id text,
  qikink_status text,
  qikink_error text,
  qikink_attempts int not null default 0,
  courier text,
  awb text,
  tracking_link text,
  checked_at timestamptz,
  help_message text,
  help_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists shop_orders_created on public.shop_orders (created_at desc);
create index if not exists shop_orders_user on public.shop_orders (user_id) where user_id is not null;
create index if not exists shop_orders_status on public.shop_orders (status, qikink_state);

alter table public.shop_settings enable row level security;
alter table public.shop_orders enable row level security;
revoke all on public.shop_settings, public.shop_orders from anon, authenticated;
grant all on public.shop_settings, public.shop_orders to service_role;
