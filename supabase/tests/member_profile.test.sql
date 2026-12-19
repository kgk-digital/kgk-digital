-- Card #80: what a member may change in their own record.
-- Run with: npm run db:test. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(11);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-00000000000a', 'anna@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@test.local', 'authenticated', 'authenticated');

insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select v.id::uuid, v.auth_id::uuid, v.name, 'Test', lower(v.name) || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'student'), 2025,
  (select id from public.admission_statuses where code = 'admitted'), now()
from (values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'Anna'),
  ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'Ben')
) as v(id, auth_id, name);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated", "aal": "aal1"}', true);

select lives_ok($$
  update public.members set first_name = 'Anne', last_name = 'Neu', phone = '0631 1', address = 'Musterstr. 1',
    wants_mentor = true, newsletter_opt_in = true
  where id = '10000000-0000-0000-0000-00000000000a'
$$, 'member: corrects their own record');
select lives_ok($$
  update public.members set fee_category_id = (select id from public.fee_categories where code = 'worker')
  where id = '10000000-0000-0000-0000-00000000000a'
$$, 'member: changes their own fee category');

select throws_ok(format('update public.members set %s where id = %L', v.change, '10000000-0000-0000-0000-00000000000a'),
  '42501', 'Only the chair or the secretary can change these fields', 'member: cannot change ' || v.change)
from (values
  ('email = ''x@test.local'''),
  ('birth_date = ''2000-01-01'''),
  ('is_honorary = true'),
  ('joined_fiscal_year = 2020'),
  ('consent_at = now() - interval ''1 day'''),
  ('admission_status_id = (select id from public.admission_statuses where code = ''pending'')')
) as v(change);

select is_empty($$ update public.members set phone = 'x' where id = '10000000-0000-0000-0000-00000000000b' returning id $$,
  'member: cannot change another record');

reset role;
select is((select c.code from public.members m join public.fee_categories c on c.id = m.fee_category_id
  where m.id = '10000000-0000-0000-0000-00000000000a'), 'worker', 'the new fee category is saved');
select is((select count(*) from public.audit_log where table_name = 'members' and action = 'update'
  and actor = '00000000-0000-0000-0000-00000000000a'), 2::bigint, 'the audit log records both changes and who made them');

select * from finish();
rollback;
