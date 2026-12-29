-- Card #128: the directory of the members, opt-in.
-- Run with: npm run db:test. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(14);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-00000000000a', 'anna@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000c', 'carl@test.local', 'authenticated', 'authenticated');

-- Anna: honorary member. Ben: admitted this year, fee not paid yet (dormant).
-- Carl: applicant, not a member yet.
insert into public.members (id, auth_user_id, first_name, last_name, email, phone, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, is_honorary, consent_at)
select v.id::uuid, v.auth_id::uuid, v.name, 'Test', lower(v.name) || '@test.local', '0631 ' || v.name, '1995-05-05',
  'Kaiserslautern', (select id from public.fee_categories where code = 'student'), public.current_fiscal_year(),
  (select id from public.admission_statuses where code = v.admission), v.honorary, now()
from (values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'Anna', 'admitted', true),
  ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'Ben', 'admitted', false),
  ('10000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000c', 'Carl', 'pending', false)
) as v(id, auth_id, name, admission, honorary);

select is(
  (select array_agg(status order by member_id) from public.member_statuses(public.current_fiscal_year())
   where member_id::text like '10000000-0000-0000-0000-00000000000%'),
  array['honorary', 'dormant', 'pending'], 'the test members have the expected statuses');

set local role authenticated;

-- Anna joins the directory, without showing e-mail or phone.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated", "aal": "aal1"}', true);
select lives_ok($$
  insert into public.member_directory_entries (member_id, city, can_help_with)
  values ('10000000-0000-0000-0000-00000000000a', 'Kaiserslautern', 'Wohnungssuche')
$$, 'member: creates their own entry');
select throws_ok($$
  insert into public.member_directory_entries (member_id) values ('10000000-0000-0000-0000-00000000000b')
$$, '42501', null, 'member: cannot list somebody else');

-- Ben is not listed yet but, as a member, sees Anna.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated", "aal": "aal1"}', true);
-- Only the people of this test: the demo data may list others.
select is((select array_agg(first_name) from public.member_directory() where member_id::text like '10000000-%'), array['Anna'],
  'member: sees only those who agreed to be listed');
select is((select email from public.member_directory() where member_id::text like '10000000-%'), null, 'e-mail hidden unless the person chose to show it');
select is((select phone from public.member_directory() where member_id::text like '10000000-%'), null, 'phone hidden unless the person chose to show it');
select is((select count(*) from public.member_directory_entries), 0::bigint,
  'member: cannot read the entries of others from the table');
select is_empty($$ update public.member_directory_entries set city = 'x'
  where member_id = '10000000-0000-0000-0000-00000000000a' returning member_id $$,
  'member: cannot change the entry of somebody else');
select lives_ok($$
  insert into public.member_directory_entries (member_id, show_email, show_phone)
  values ('10000000-0000-0000-0000-00000000000b', true, true)
$$, 'dormant member: joins too');

-- Carl, an applicant, sees nobody and is not shown even with an entry.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated", "aal": "aal1"}', true);
select is((select count(*) from public.member_directory()), 0::bigint, 'applicant: sees nobody');
insert into public.member_directory_entries (member_id) values ('10000000-0000-0000-0000-00000000000c');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated", "aal": "aal1"}', true);
select results_eq($$ select first_name, email, phone from public.member_directory() where member_id::text like '10000000-%' $$,
  $$ values ('Anna'::text, null::text, null::text), ('Ben', 'ben@test.local', '0631 Ben') $$,
  'shows what each person chose; applicants are not listed');

-- Ben leaves: his entry is gone at once.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated", "aal": "aal1"}', true);
delete from public.member_directory_entries where member_id = '10000000-0000-0000-0000-00000000000b';
reset role;
select is((select count(*) from public.member_directory_entries where member_id = '10000000-0000-0000-0000-00000000000b'),
  0::bigint, 'leaving deletes the entry');

set local role anon;
select throws_ok($$ select * from public.member_directory() $$, '42501', null, 'visitors cannot read the directory');
reset role;

delete from public.members where id = '10000000-0000-0000-0000-00000000000c';
select is((select count(*) from public.member_directory_entries where member_id = '10000000-0000-0000-0000-00000000000c'),
  0::bigint, 'the entry goes with the member record');

select * from finish();
rollback;
