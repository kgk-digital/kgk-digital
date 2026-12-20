-- Card #65, part 2: voting right from rules, fees, assemblies and attendance.
-- Rolled back at the end.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(12);

-- Anna pays and comes, Ben pays and is represented once, Cleo does not pay, Sara is the
-- secretary general. Fiscal year 2090: no other data can interfere.
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-00000000000' || v.n)::uuid, lower(v.name) || '@test.local', 'authenticated', 'authenticated'
from (values ('a', 'Anna'), ('b', 'Ben'), ('c', 'Cleo'), ('d', 'Sara')) as v(n, name);

insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, ('00000000-0000-0000-0000-00000000000' || v.n)::uuid,
  v.name, 'Test', lower(v.name) || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'worker'), 2090,
  (select id from public.admission_statuses where code = 'admitted'), now()
from (values ('a', 'Anna'), ('b', 'Ben'), ('c', 'Cleo'), ('d', 'Sara')) as v(n, name);

insert into public.memberships (member_id, fiscal_year, amount_due, paid, paid_at)
select ('10000000-0000-0000-0000-00000000000' || n)::uuid, 2090, 30, true, now() from unnest(array['a', 'b']) n;

insert into public.board_roles (member_id, role_id, starts_on) values
  ('10000000-0000-0000-0000-00000000000d', (select id from public.board_role_types where code = 'secretary'), '2026-01-01');

-- 1 and 2 closed, 3 cancelled, 4 past but not closed, 5 later.
insert into public.assemblies (id, type_id, fiscal_year, title_de, agenda_de, held_at, status_id)
select ('30000000-0000-0000-0000-00000000000' || v.n)::uuid,
  (select id from public.assembly_types where code = 'ordinary'), 2090, 'Test', 'TOP 1', v.held_at::timestamptz,
  (select id from public.assembly_statuses where code = v.status)
from (values
  (1, '2090-11-01', 'closed'), (2, '2090-12-01', 'closed'), (3, '2090-12-10', 'cancelled'),
  (4, '2090-12-20', 'scheduled'), (5, '2091-03-01', 'closed')
) as v(n, held_at, status);

insert into public.attendance (assembly_id, member_id, status_id)
values ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-00000000000a',
  (select id from public.attendance_statuses where code = 'present'));
-- Ben is represented by Anna: that counts as attending. Excused does not.
insert into public.attendance (assembly_id, member_id, proxy_member_id, status_id)
values ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-00000000000b',
  '10000000-0000-0000-0000-00000000000a', (select id from public.attendance_statuses where code = 'absent'));
insert into public.attendance (assembly_id, member_id, status_id)
values ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-00000000000b',
  (select id from public.attendance_statuses where code = 'excused'));

select results_eq($$select * from public.statute_rules()$$, $$values (10, 2, 1, 2)$$, 'rules in force come from the table');
insert into public.rules (key, value, source_article, effective_from) values
  ('membership.dormant_years_to_exclusion', '5', 'test', current_date + 1);
select is((select dormant_years_to_exclusion from public.statute_rules()), 2, 'a future rule does not apply yet');
insert into public.rules (key, value, source_article, effective_from) values
  ('membership.dormant_years_to_exclusion', '3', 'test', current_date);
select is((select dormant_years_to_exclusion from public.statute_rules()), 3, 'a new rule applies from its date');

create function pg_temp.act_as(n text, aal text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000000' || n, 'aal', aal)::text, true);
end $$;

set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok($$select * from public.voting_rights(2090)$$, '42501', null, 'visitor computes no voting right');

set local role authenticated;
select pg_temp.act_as('d', 'aal2');

prepare rights(text) as
  select v.voting_right from public.voting_rights(2090, $1::timestamptz) v
  join public.members m on m.id = v.member_id where m.email like '%@test.local' order by m.first_name;

select results_eq($$execute rights('2090-10-15')$$, array['allowed', 'allowed', 'not_active', 'not_active'],
  'before the first assembly the fee alone decides');
select results_eq($$execute rights('2090-12-31')$$, array['allowed', 'allowed', 'not_active', 'not_active'],
  '1 of 2 is enough, present or represented');
select results_eq($$execute rights('2091-04-01')$$, array['low_attendance', 'low_attendance', 'not_active', 'not_active'],
  '1 of 3 is not enough');
select is((select assemblies_held from public.voting_rights(2090, '2090-12-31')
  where member_id = '10000000-0000-0000-0000-00000000000a'), 2, 'cancelled and open assemblies do not count');
select is((select assemblies_attended from public.voting_rights(2090, '2090-12-31')
  where member_id = '10000000-0000-0000-0000-00000000000b'), 1, 'being represented is attending, being excused is not');
select is((select assemblies_held from public.voting_rights(2090, '2090-12-01')
  where member_id = '10000000-0000-0000-0000-00000000000a'), 1, 'an assembly does not count for itself');

select pg_temp.act_as('a', 'aal1');
select results_eq($$select member_id, voting_right from public.voting_rights(2090, '2090-12-31')$$,
  $$values ('10000000-0000-0000-0000-00000000000a'::uuid, 'allowed')$$, 'a member sees their own right only');
select isnt_empty($$select 1 from public.rules$$, 'a member reads the rules');

select * from finish();
rollback;
