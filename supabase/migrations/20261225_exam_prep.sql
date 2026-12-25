-- Preparation bar in the exam capsules (25 Dec 2026). Code: lib/prep.ts (scoring), lib/prep-server.ts.

-- One row per student and capsule: every question met, the best score of each chapter, the bar.
-- seen: {"A1": {"<question key>": 0 wrong, 1 right after seeing the answer, 2 right first time, 3 shown but not answered}}
create table if not exists public.exam_prep (
  user_id uuid not null references auth.users(id) on delete cascade,
  series_id text not null,
  seen jsonb not null default '{}',
  best jsonb not null default '{}',
  counted bigint[] not null default '{}',
  percent numeric not null default 0,
  attempted integer not null default 0,
  correct integer not null default 0,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, series_id)
);
alter table public.exam_prep enable row level security;
revoke all on public.exam_prep from anon, authenticated;

-- The same question has the same key in every test, whatever its option order. Must match questionKey() in lib/prep-server.ts.
create or replace function public.capsule_question_key(q jsonb) returns text language sql immutable set search_path = public as $$
  select left(md5(coalesce(q->>'q', '') || chr(1) || coalesce(q->>'image', '') ||
    coalesce((select string_agg(chr(1) || o, '' order by o collate "C") from jsonb_array_elements_text(q->'options') o), '')), 10)
$$;
revoke all on function public.capsule_question_key(jsonb) from public, anon, authenticated;

-- Chapter codes of every published test, without sending the questions themselves.
create or replace function public.capsule_chapter_codes(p_series text)
returns table (title text, paper text, codes jsonb) language sql stable set search_path = public as $$
  select t.title, t.paper, coalesce((select jsonb_agg(q->>'chapter' order by n) from jsonb_array_elements(t.questions) with ordinality x(q, n)), '[]')
  from mock_tests t where t.series_id = p_series and t.is_published order by t.id
$$;
revoke all on function public.capsule_chapter_codes(text) from public, anon, authenticated;
grant execute on function public.capsule_chapter_codes(text) to service_role;

-- Chapters for the older NDA questions that carry no chapter of their own. The tests are not changed.
create table if not exists public.capsule_question_tags (key text primary key, chapter text not null);
alter table public.capsule_question_tags enable row level security;
revoke all on public.capsule_question_tags from anon, authenticated;

with map as (select unnest(string_to_array(hs, ' ')) h6, c from (values
  ('B1','e1a9d8 f55f58 ddebe2 96d6fa dd1386 780696 0078c8 4e02a9 32e1e8 9e3a16 876335 9253ea e2cb48 0e135b b72b9f 35dfa7 595a11 fe09bb 53a109 a966ca'),
  ('B2','0dbd9f e6094e 754c1f d744c6 b8f44c 2bb7a1 c25b3f f1de00 ea2203 3287fe 320d0b 3b8ca3 1212eb fd9517 99854c a88bb2 84d40d f452bf 616350 bd24d2'),
  ('B3','562557 3f78dd 22287f a1c267 76f8cf fa0da0 88a2e9 34041c 829a4f c98355 07088a 4ce83c d07332 d03909 b14d54 e8ed19 c69751 dc0281 da7322 7f38a2'),
  ('B4','43ddbf bdc729 041637 185381 4abeba 0bdf83 7fdfe9 d71421 59490d aee01b e76b5e f9516e 8234ad ade072 64e890 fe0915 9d745d 252886 a680a6 e2bb44'),
  ('B5','72c3c6 ea4ed8 ab826d a6c0cb 468041 240b6b fadb37 7843c5 89a2de 444057 0ef771 1f05b3 8dfd65 4697e5 a08abb 1cce78 d0bb0b 4fb9bf 05f468 b85b3f'),
  ('C1','e9c988 de6b9e 71b4ad fac7e2 9b3f9b 12b1aa 67aad5 f4f589 4c2c92 4b1af9 13d502 40c45e 7a2fdc a0609e 141f67 85fb37 3cb8fd 9eba97 90e0bb'),
  ('C2','6b0737 37a298 481402 63530c'),
  ('C3','b3ae26 bd398a 5f8c08 c097de 4fc2e2'),
  ('C4','dad690 f9c8e7 527842'),
  ('C5','9e69a1 a8712f 3a2fac 0d4e5d d2c107'),
  ('C6','193c64 97a08c c0d5ba 002885 0a4234 91e033 b060e9 eb49db 7d5606 c381bc 2b47a6 a16a2d 41736c 5745e5'),
  ('C7','ba6bbf c53c75 11f30d c7e968 b5d56c 7bdcdc ddde15 a7495c 66f35e b8201b 05e931 814526 4b9db4 0aeb4d 515a84 ef0e9c 2dc0a8 9b9a86 7534cd f077d9 859ce8 4c3801 41cd96 863abd 6f7e31 5ca3b1 657839'),
  ('C8','c5629d a13670'),
  ('D1','8d17e0 2008ff 34def3 0b23cc 9f8439 724f91 8b60f9 b755d7 35550b 1aed2f'),
  ('D2','725178 e3b8c6 6f67c1 8cd9ed 3dc850 166ed7 722f0a 2cb193'),
  ('D3','f4cffd ff7f5b 96cf05'),
  ('D4','cdf6d5 03b608 5255d1 689921 4b2609 682438 ca5023'),
  ('D5','d9e917 be690d 7e9593 39efb2 44b9bb f59c24 b942b0 e6a043 955a48 d73252'),
  ('E1','785a49 f86a29 28f743 1bcb89 2ef947 97376f 26f14d 4aa145 f35493 2aa391 81cbd2 12540f 76c9cc'),
  ('E2','d828d3 ec4865 f77f63 ca602e 104939 a75264 c91f5e 173abd 340ccc ffa919 7aed24 53c894 3d2dae'),
  ('F1','0277fd ecb35c 4dd4b1 d0a6e4 71f5e3 b58e3c e45938 b06b6b 372128 6a0e6b f3758f c98c6e 25d84f 7ba1cb f6ba37 969880 1a437b 790bf4 83702a 553284 c3408f 76cc1a 34a752 474c86 c8d032 8f1338 acb0d5 13d5fa 8aad13'),
  ('F2','b224e2 49014a 1dee34 db34f4 5f0ce4 5177ee 26b1a7 21b8da'),
  ('G1','cbab2e 724207 b1715c b75664 3c7c88 155ff7 767542 36dd19 bf7a3a 935d08'),
  ('G2','a25f62 af0aa6 76d367 c17e98'),
  ('G3','048e2b d6bb3e 4c94de 9d54b7 b9575c 267c8c 52bd3a 2ca4c6 c144cc'),
  ('G4','ed3851 8e7a41 45a19e fe2438'),
  ('H1','571308 b9a695 152be2 8f66db a1b0e1 263fa5 425bb6 72aa2d 74ee1d 577c77'),
  ('I1','0f1d29 96dc2d 688be1 5a4fec'),
  ('J1','140de8 9dc5c5 07512c 5deb67 39b510 c31caf 5c0b82 74cb26 7df419 e1ab58 a787dc 659241 0c4345 301b41 1b1070 0f7666 08faa1 27125a 329f8b 9aa377 3546d8 f2e35e e4a65c 71e8ee'),
  ('A1','910df5 54da7c ca3111 de19a0 a2e534 edf94f b44ab8 536008 b79c5c e216a8 a7a10f 831cf0 677351 071e7a 19f1ea 6939ae c1cfdc 40e57a 71d8aa ce0be9 070d34 5bff0e fd1d98 ecbe73 6fa31c f2e61f cc126c 0f5043 343350 10a29d 1c6b39 0b18f7 538de0 55f20d'),
  ('A2','6ce8e8 eb794c 471020 57f659 ce092a fd0178 8757bd a36e11 45b361 5801c1 3aa501 563ac5'),
  ('A3','56432e 0437aa a878a4 6e2da2 bae43f f182c7 cb5476'),
  ('A4','da7900 84d518 c2d591 5e7417 a9ace0 a32e6f 9adfae 31727c 74d6fe d18f36 763015 beed9f 1f7d52 71eba4 c0ff1f afa009 c12c9c dc0ac1 d267f9 5522de'),
  ('A5','6c7741 21bf2f 523f86 dfbcd0 41f16c 441ed8 e500e3 91fe58 4279f0 3d21fa a43286 8441dd 3e7f3b 62a54b 3ef4e4 fd38bd 0c7c64 aeacdd 3a9ba6 ba1776 ff704c bf2e61 bcea7c b27e9f ea939e 70f486 10bad4 28fa1c 8dc898 2d02f6 bd85d0 dfaf62 900189 f8284d 7902e2 6d4638 e5d1ad 8ec0cc'),
  ('A6','75f94f d86425 652913 5a8e71 199c61 1de305 9d2662 bc6a98 c9ee82 804af6 2c772f edfa2a 0336ac f9ae3e 10b9e7 ba3ec5 dcab37 79367a 3623ab 1c076e a07f35 fe5838 1ab1cc bba77d'),
  ('A7','59ff22 2f2a79 a2d8a8 2a40cf 6257ce 9a51e6 d6d4b8 89a7a3 1c70bf 2efc3d 0f3dc3 9b450e e6366f 27b5ce 462a6f e44786'),
  ('A8','23a0c6 bf0930 73b25e 0da9f6 698268 9f714d 110a29 f93672 8b4e0e bc4828 3a6410 4f4010 bb91ba'),
  ('A9','aa739d 43d905 144bf2 208a9e 191883 79e870 885105 443013 2c2f69 dbe8b1 0287db 902855 71f40b 3859a2 2a9bf6 55a3f1 f16bda 165ebb 3e9fd8 313269 6c147c b7dc8f f769dd fe4428 0d2ade e50204 37c107 4b6032 84cc29'),
  ('A10','2d1af4 77c692 37fd75 c75269 91252f 3ca536 163035 690ca5 964ffd 430a7f b5a0d6 bf37da 3a8dba 2568d6 1ead5f 93ac98 1335af f1f35c 6a58d0 d73fa5 01391b 3082be bb3a8b')
) v(c, hs)),
u as (
  select q, q->>'chapter' c, m.paper ilike '%math%' maths, public.capsule_question_key(q) key
  from mock_tests m, jsonb_array_elements(m.questions) q where m.series_id in ('nda-1-2027', 'nda-2-2027')
),
known as (select key, maths, mode() within group (order by c) c from u where c is not null group by 1, 2),
untagged as (
  select distinct on (key) key, maths,
    left(md5(q->>'q' || coalesce(q->>'image', '') || coalesce((select string_agg(o, '|' order by o) from jsonb_array_elements_text(q->'options') o), '')), 6) h6
  from u where c is null
)
insert into public.capsule_question_tags (key, chapter)
select t.key, coalesce(k.c, map.c) from untagged t left join known k using (key, maths) left join map using (h6)
where coalesce(k.c, map.c) is not null and t.maths = (coalesce(k.c, map.c) like 'A%')
on conflict (key) do nothing;
