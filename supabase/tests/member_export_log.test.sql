-- Card #114: log of the CSV exports of the member register.
-- Run with: npm run db:test. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(10);

-- a: chair, b: secretary, c: sport, d: member.
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-00000000000' || n)::uuid, 'x114-' || n || '@test.local', 'authenticated', 'authenticated'
from unnest(array['a', 'b', 'c', 'd']) n;
insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select ('10000000-0000-0000-0000-00000000000' || n)::uuid, ('00000000-0000-0000-0000-00000000000' || n)::uuid,
  'Person ' || n, 'Test', 'x114-' || n || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'worker'), 2025,
  (select id from public.admission_statuses where code = 'admitted'), now()
from unnest(array['a', 'b', 'c', 'd']) n;
insert into public.board_roles (member_id, role_id, starts_on)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, t.id, '2026-01-01'
from (values ('a', 'president'), ('b', 'secretary'), ('c', 'sport')) as v(n, role)
join public.board_role_types t on t.code = v.role;

create function pg_temp.act_as(n text, aal text default 'aal2') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000000' || n, 'aal', aal)::text, true);
end $$;
-- Test entries only: a local database may hold others.
create function pg_temp.entries() returns bigint language sql as $$
  select count(*) from public.member_exports where exported_by::text like '00000000-0000-0000-0000-00000000000_';
$$;

set local role authenticated;
select pg_temp.act_as('c');
select lives_ok($$select public.log_member_export('active', false)$$, 'a board member logs an export');
select is(pg_temp.entries(), 0::bigint, 'but does not read the log');
select pg_temp.act_as('a');
select lives_ok($$select public.log_member_export('all', true)$$, 'the chair logs an export with contacts');
select pg_temp.act_as('c', 'aal1');
select throws_ok($$select public.log_member_export('all', false)$$, '42501', null, 'not without the second factor');
select pg_temp.act_as('d', 'aal1');
select throws_ok($$select public.log_member_export('all', false)$$, '42501', null, 'not a member');
select throws_ok($$insert into public.member_exports (exported_by, status_filter, with_contacts)
  values ('00000000-0000-0000-0000-00000000000d', 'all', false)$$, '42501', null, 'nobody writes the log directly');

select pg_temp.act_as('b');
select results_eq(
  $$select exported_by, status_filter, with_contacts from public.member_exports
    where exported_by::text like '00000000-0000-0000-0000-00000000000_' order by exported_at, with_contacts$$,
  $$values ('00000000-0000-0000-0000-00000000000c'::uuid, 'active', false),
           ('00000000-0000-0000-0000-00000000000a'::uuid, 'all', true)$$,
  'the secretary reads who exported what');
select throws_ok($$delete from public.member_exports$$, '42501', null, 'and cannot delete it');
select throws_ok($$update public.member_exports set with_contacts = false$$, '42501', null, 'nor change it');
select pg_temp.act_as('a');
select is(pg_temp.entries(), 2::bigint, 'the chair reads it too');

select * from finish();
rollback;
