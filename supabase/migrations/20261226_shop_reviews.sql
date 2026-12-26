-- T-shirt reviews (26 Dec 2026). Only the server (service role) reads or writes this table.
-- One review per delivered order, written by the buyer from their own order page.
create table if not exists public.shop_reviews (
  id uuid primary key default gen_random_uuid(),
  order_no text not null unique references public.shop_orders (order_no) on delete cascade,
  tee text not null,
  name text not null,
  stars int not null check (stars between 1 and 5),
  body text not null default '',
  photo text, -- small JPEG, base64
  has_photo boolean not null default false,
  free boolean not null default false, -- the T-shirt came free with the Lifetime Pass
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists shop_reviews_created on public.shop_reviews (created_at desc);

alter table public.shop_reviews enable row level security;
revoke all on public.shop_reviews from anon, authenticated;
grant all on public.shop_reviews to service_role;
