-- NDA 2 / CDS 2 2027 exam day is 19 Sep 2027 (UPSC calendar 2027), not 5 Sep.
-- Moves anyone who already bought the NDA 2 2027 capsule to the new end date. Safe to run more than once.
update exam_purchases
   set expires_at = '2027-09-19T23:59:59+05:30'
 where series_id = 'nda-2-2027'
   and expires_at = '2027-09-05T23:59:59+05:30';

update profiles p
   set pro_expires_at = '2027-09-19T23:59:59+05:30'
 where p.pro_expires_at = '2027-09-05T23:59:59+05:30'
   and exists (select 1 from exam_purchases e where e.user_id = p.id and e.series_id = 'nda-2-2027');

-- Check: tests per capsule.
select series_id,
       count(*) filter (where title not like 'Chapter-wise · %') as full_tests,
       count(*) filter (where title like 'Chapter-wise · %') as chapter_sets
  from mock_tests
 group by series_id
 order by series_id;
