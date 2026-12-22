-- Card #116: mandates of the board and reset of the second factor.
-- Run with: npm run db:test. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(19);

-- a: chair, b: vice chair, c: sport, d: member, e: has never signed in.
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-00000000000' || n)::uuid, 'm116-' || n || '@test.local', 'authenticated', 'authenticated'
from unnest(array['a', 'b', 'c', 'd']) n;
insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select ('10000000-0000-0000-0000-00000000000' || n)::uuid,
  case when n <> 'e' then ('00000000-0000-0000-0000-00000000000' || n)::uuid end,
  'Person ' || n, 'Test', 'm116-' || n || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'worker'), 2025,
  (select id from public.admission_statuses where code = 'admitted'), now()
from unnest(array['a', 'b', 'c', 'd', 'e']) n;
-- A local database may hold another chair: only the test mandates count here.
alter table public.board_roles disable trigger board_roles_keep_president;
delete from public.board_roles;
alter table public.board_roles enable trigger board_roles_keep_president;
insert into public.board_roles (member_id, role_id, starts_on)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, t.id, current_date - 100
from (values ('a', 'president'), ('b', 'vice'), ('c', 'sport')) as v(n, role)
join public.board_role_types t on t.code = v.role;

create function pg_temp.act_as(n text, aal text default 'aal2') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000000' || n, 'aal', aal)::text, true);
end $$;
create function pg_temp.appoint(n text, role text, starts date) returns void language sql as $$
  insert into public.board_roles (member_id, role_id, starts_on)
  select ('10000000-0000-0000-0000-00000000000' || n)::uuid, t.id, starts from public.board_role_types t where t.code = role;
$$;
create function pg_temp.end_chair(n text, day date) returns void language sql as $$
  update public.board_roles set ends_on = day
  where member_id = ('10000000-0000-0000-0000-00000000000' || n)::uuid
    and role_id = (select id from public.board_role_types where code = 'president');
$$;

set local role authenticated;

-- Mandates
select pg_temp.act_as('b');
select throws_ok($$select pg_temp.appoint('d', 'culture', current_date)$$, '42501', null, 'the vice chair records no mandate');
select pg_temp.act_as('a', 'aal1');
select throws_ok($$select pg_temp.appoint('d', 'culture', current_date)$$, '42501', null, 'nor does the chair without the second factor');
select pg_temp.act_as('a');
select lives_ok($$select pg_temp.appoint('d', 'culture', current_date)$$, 'the chair records a mandate');
select throws_ok($$select pg_temp.appoint('d', 'culture', current_date)$$, '23505', null, 'not the same one twice');
select throws_ok($$select pg_temp.end_chair('a', current_date)$$, '23514', null, 'the only chair cannot leave today');
select throws_ok($$select pg_temp.end_chair('a', current_date + 30)$$, '23514', null, 'nor on a later day');
select lives_ok($$select pg_temp.appoint('d', 'president', current_date + 10)$$, 'the next chair starts later');
select throws_ok($$select pg_temp.end_chair('a', current_date + 5)$$, '23514', null, 'days without a chair in between are refused');
select lives_ok($$select pg_temp.end_chair('a', current_date + 9)$$, 'a handover without a gap is accepted');
select throws_ok($$delete from public.board_roles where member_id = '10000000-0000-0000-0000-00000000000d'
  and role_id = (select id from public.board_role_types where code = 'president')$$, '23514', null,
  'the next chair cannot be removed any more');

-- Second factor
select is(public.start_second_factor_reset('10000000-0000-0000-0000-00000000000d'),
  '00000000-0000-0000-0000-00000000000d'::uuid, 'the chair resets the second factor of a member');
select throws_ok($$select public.start_second_factor_reset('10000000-0000-0000-0000-00000000000a')$$, '42501', null, 'not their own');
select is(public.start_second_factor_reset('10000000-0000-0000-0000-00000000000e'), null, 'nothing to reset without an account');
select pg_temp.act_as('b');
select is(public.start_second_factor_reset('10000000-0000-0000-0000-00000000000a'),
  '00000000-0000-0000-0000-00000000000a'::uuid, 'the vice chair resets the one of the chair');
select pg_temp.act_as('b', 'aal1');
select throws_ok($$select public.start_second_factor_reset('10000000-0000-0000-0000-00000000000d')$$, '42501', null, 'not without the own second factor');
select pg_temp.act_as('c');
select throws_ok($$select public.start_second_factor_reset('10000000-0000-0000-0000-00000000000d')$$, '42501', null, 'not another board member');
select pg_temp.act_as('d', 'aal1');
select throws_ok($$select public.start_second_factor_reset('10000000-0000-0000-0000-00000000000c')$$, '42501', null, 'not a member');

reset role;
select results_eq(
  $$select actor, row_id from public.audit_log where table_name = 'second_factor' and row_id::text like '10000000-0000-0000-0000-00000000000_' order by id$$,
  $$values ('00000000-0000-0000-0000-00000000000a'::uuid, '10000000-0000-0000-0000-00000000000d'::uuid),
           ('00000000-0000-0000-0000-00000000000b'::uuid, '10000000-0000-0000-0000-00000000000a'::uuid)$$,
  'every reset is in the audit trail, with who did it');
set local role anon;
select throws_ok($$select public.start_second_factor_reset('10000000-0000-0000-0000-00000000000d')$$, '42501', null, 'not a visitor');

select * from finish();
rollback;
