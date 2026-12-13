-- ₹19 NDA 2 guide: link each purchase to the buyer's site account, so it shows when they sign in.
-- Run after 20261213_nda2_guide_chat.sql. Safe to re-run.
alter table public.guide_students add column if not exists user_id uuid references auth.users(id) on delete set null;
alter table public.guide_students add column if not exists email text;
alter table public.guide_students add column if not exists phone text;
create index if not exists guide_students_user_idx on public.guide_students (user_id);
create index if not exists guide_students_email_idx on public.guide_students (email);
create index if not exists guide_students_phone_idx on public.guide_students (phone);
