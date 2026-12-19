-- Card #112: who reads phone and address, role by role.
-- Run with: npm run db:test. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(29);

-- One person per role. Anna is a plain member.
create temporary table people (n integer, name text, role_code text);
insert into people values
  (1, 'anna', null), (2, 'pat', 'president'), (3, 'sue', 'secretary'), (4, 'tina', 'treasurer'),
  (5, 'sam', 'sport'), (6, 'vic', 'vice'), (7, 'kai', 'auditor');

insert into auth.users (id, email, aud, role)
select format('00000000-0000-0000-0000-%s', lpad(n::text, 12, '0'))::uuid, name || '@test.local', 'authenticated', 'authenticated'
from people;

insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, phone, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select format('10000000-0000-0000-0000-%s', lpad(n::text, 12, '0'))::uuid,
  format('00000000-0000-0000-0000-%s', lpad(n::text, 12, '0'))::uuid,
  name, 'Test', name || '@test.local', '1995-05-05', '0631 ' || n, 'Street ' || n,
  (select id from public.fee_categories where code = 'worker'), 2025,
  (select id from public.admission_statuses where code = 'admitted'), now()
from people;

insert into public.board_roles (member_id, role_id, starts_on)
select format('10000000-0000-0000-0000-%s', lpad(p.n::text, 12, '0'))::uuid, t.id, '2026-01-01'
from people p join public.board_role_types t on t.code = p.role_code;

-- Signs in as person n, with the given factor.
create function pg_temp.sign_in(n integer, aal text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', format('00000000-0000-0000-0000-%s', lpad(n::text, 12, '0')),
    'role', 'authenticated', 'aal', aal)::text, true);
$$;
-- Test rows only: a local database may hold other members.
create function pg_temp.contacts() returns bigint language sql as $$
  select count(*) from public.member_contact_details() where address like 'Street _';
$$;
create function pg_temp.member_entries() returns bigint language sql as $$
  select count(*) from public.audit_log where table_name = 'members' and after ->> 'address' like 'Street _';
$$;

-- Visitor
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok('select * from public.member_contact_details()', '42501', null, 'visitor: cannot call the function');
select throws_ok('select phone from public.members', '42501', null, 'visitor: cannot read the phone column');

reset role;
set local role authenticated;

-- Member
select pg_temp.sign_in(1, 'aal1');
select results_eq('select phone, address from public.member_contact_details()',
  $$ values ('0631 1', 'Street 1') $$, 'member: reads her own phone and address, and no other');
select throws_ok('select phone from public.members', '42501', null, 'member: the phone column is closed');
select throws_ok('select address from public.members', '42501', null, 'member: the address column is closed');
select throws_ok('select * from public.members', '42501', null, 'member: select * is refused');
select lives_ok($$ update public.members set phone = '0631 99', address = 'Street 9' where auth_user_id = (select auth.uid()) $$,
  'member: still changes her own phone and address');
select results_eq('select phone, address from public.member_contact_details()',
  $$ values ('0631 99', 'Street 9') $$, 'member: reads the new values');
select is(pg_temp.member_entries(), 0::bigint, 'member: no audit entry');

-- The three roles that may read them
select pg_temp.sign_in(2, 'aal2');
select is(pg_temp.contacts(), 7::bigint, 'chair: reads every contact');
select is(pg_temp.member_entries(), 8::bigint, 'chair: reads the audit entries of members');
select pg_temp.sign_in(3, 'aal2');
select is(pg_temp.contacts(), 7::bigint, 'secretary: reads every contact');
select is(pg_temp.member_entries(), 8::bigint, 'secretary: reads the audit entries of members');
select pg_temp.sign_in(4, 'aal2');
select is(pg_temp.contacts(), 7::bigint, 'treasurer: reads every contact');
select is(pg_temp.member_entries(), 8::bigint, 'treasurer: reads the audit entries of members');
select throws_ok('select phone from public.members', '42501', null, 'treasurer: through the function only');

-- Same person without the second factor
select pg_temp.sign_in(4, 'aal1');
select is(pg_temp.contacts(), 1::bigint, 'treasurer without 2FA: her own contact only');
select is(pg_temp.member_entries(), 0::bigint, 'treasurer without 2FA: no audit entry');

-- The other board roles
select pg_temp.sign_in(5, 'aal2');
select is(pg_temp.contacts(), 1::bigint, 'sport: his own contact only');
select is(pg_temp.member_entries(), 0::bigint, 'sport: no audit entry of members');
select is((select count(*) from public.members where email like '%@test.local'), 7::bigint,
  'sport: still reads the rest of every record');
select throws_ok('select phone from public.members', '42501', null, 'sport: the phone column is closed');
select throws_ok($$ update public.members set newsletter_opt_in = true where phone = '0631 2' $$, '42501', null,
  'sport: cannot guess a phone number with a filter');
select ok((select count(*) from public.audit_log where table_name = 'board_roles') >= 6,
  'sport: still reads the other audit entries');
select pg_temp.sign_in(6, 'aal2');
select is(pg_temp.contacts(), 1::bigint, 'vice chair: his own contact only');
select pg_temp.sign_in(7, 'aal2');
select is(pg_temp.contacts(), 1::bigint, 'auditor: his own contact only');
select is(pg_temp.member_entries(), 0::bigint, 'auditor: no audit entry of members');

-- The server
reset role;
set local role service_role;
select is((select count(*) from public.members where address like 'Street _'), 7::bigint,
  'server: still reads the columns');

reset role;

-- A column added to members later is closed until its migration grants it.
-- This test names the column, instead of a page that breaks without a reason.
select is_empty($$
  select attname from pg_catalog.pg_attribute
  where attrelid = 'public.members'::regclass and attnum > 0 and not attisdropped
    and attname not in ('phone', 'address')
    and not has_column_privilege('authenticated', attrelid, attnum, 'select')
$$, 'every column of members except phone and address can be read (missing: grant select (column))');

select * from finish();
rollback;
