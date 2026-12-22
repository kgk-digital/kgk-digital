-- Card #85: decision about an application. Rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(13);

-- Sara is the secretary general, Tom the treasurer. Paul, Rita and Uma applied.
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-00000000000' || v.n)::uuid, lower(v.name) || '@test.local', 'authenticated', 'authenticated'
from (values ('a', 'Sara'), ('b', 'Tom'), ('c', 'Paul')) as v(n, name);
insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid,
  case when v.n in ('a', 'b', 'c') then ('00000000-0000-0000-0000-00000000000' || v.n)::uuid end,
  v.name, 'Test', lower(v.name) || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'worker'), 2025,
  (select id from public.admission_statuses where code = v.admission), now()
from (values ('a', 'Sara', 'admitted'), ('b', 'Tom', 'admitted'), ('c', 'Paul', 'pending'),
  ('d', 'Rita', 'pending'), ('e', 'Uma', 'pending')) as v(n, name, admission);
insert into public.board_roles (member_id, role_id, starts_on)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, t.id, '2026-01-01'
from (values ('a', 'secretary'), ('b', 'treasurer')) as v(n, role)
join public.board_role_types t on t.code = v.role;

-- 1 took place, 2 was cancelled, 3 comes later.
insert into public.assemblies (id, type_id, fiscal_year, title_de, agenda_de, held_at, status_id)
select ('30000000-0000-0000-0000-00000000000' || v.n)::uuid,
  (select id from public.assembly_types where code = 'ordinary'), 2026, 'Test', 'TOP 1', v.held_at::timestamptz,
  (select id from public.assembly_statuses where code = v.status)
from (values (1, '2026-10-10', 'scheduled'), (2, '2026-10-10', 'cancelled'), (3, '2090-01-01', 'scheduled')) as v(n, held_at, status);

create function pg_temp.act_as(n text, aal text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000000' || n, 'aal', aal)::text, true);
end $$;
create function pg_temp.decide(member text, assembly integer, admitted boolean) returns text language sql as $$
  select public.decide_application(('10000000-0000-0000-0000-00000000000' || member)::uuid,
    ('30000000-0000-0000-0000-00000000000' || assembly)::uuid, admitted);
$$;

set local role authenticated;
select pg_temp.act_as('c', 'aal1');
select throws_ok($$select pg_temp.decide('c', 1, true)$$, '42501', null, 'an applicant does not admit themselves');
select pg_temp.act_as('b', 'aal2');
select throws_ok($$select pg_temp.decide('c', 1, true)$$, '42501', null, 'the treasurer does not decide');
select pg_temp.act_as('a', 'aal1');
select throws_ok($$select pg_temp.decide('c', 1, true)$$, '42501', null, 'nothing without the second factor');

select pg_temp.act_as('a', 'aal2');
select is(pg_temp.decide('c', 2, true), 'assembly_invalid', 'a cancelled assembly decides nothing');
select is(pg_temp.decide('c', 3, true), 'assembly_invalid', 'nor does one that has not started');
select is(pg_temp.decide('c', 9, true), 'assembly_invalid', 'nor an unknown one');
select is(pg_temp.decide('f', 1, true), 'not_found', 'unknown person');
select is(pg_temp.decide('c', 1, true), 'admitted', 'the secretary admits Paul');
select results_eq($$select s.code, m.admitted_at_assembly_id, m.joined_fiscal_year from public.members m
  join public.admission_statuses s on s.id = m.admission_status_id where m.first_name = 'Paul' and m.last_name = 'Test'$$,
  $$values ('admitted', '30000000-0000-0000-0000-000000000001'::uuid, 2026)$$,
  'with the assembly, and as a member from its fiscal year');
select is(pg_temp.decide('c', 1, false), 'already_decided', 'a decision is not changed here');
select is(pg_temp.decide('d', 1, false), 'rejected', 'the secretary rejects Rita');
select is((select joined_fiscal_year from public.members where id = '10000000-0000-0000-0000-00000000000d'), 2025,
  'a rejection leaves the rest alone');
select is((select s.code from public.members m join public.admission_statuses s on s.id = m.admission_status_id
  where m.id = '10000000-0000-0000-0000-00000000000e'), 'pending', 'other applications stay open');

select * from finish();
rollback;
