-- Card #129: volunteer tasks, signing up and off, hours.
-- Run with: npm run db:test. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(18);

-- Anna and Ben: members. Nora: application pending. Sara: secretary general.
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-00000000000a', 'anna@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000c', 'nora@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000d', 'sara@test.local', 'authenticated', 'authenticated');

insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, ('00000000-0000-0000-0000-00000000000' || v.n)::uuid,
  v.name, 'Test', lower(v.name) || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'worker'), 2025,
  (select id from public.admission_statuses where code = v.admission), now()
from (values ('a', 'Anna', 'admitted'), ('b', 'Ben', 'admitted'), ('c', 'Nora', 'pending'), ('d', 'Sara', 'admitted'))
  as v(n, name, admission);

insert into public.board_roles (member_id, role_id, starts_on) values
  ('10000000-0000-0000-0000-00000000000d', (select id from public.board_role_types where code = 'secretary'), '2026-01-01');

create function pg_temp.act_as(n text, aal text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000000' || n, 'aal', aal)::text, true);
end $$;

set local role authenticated;

-- The board publishes: one place to come, one task that is over.
select pg_temp.act_as('d', 'aal2');
select lives_ok($$
  insert into public.volunteer_tasks (id, title_de, starts_at, ends_at, needed) values
    ('20000000-0000-0000-0000-000000000001', 'Aufbau', now() + interval '7 days', now() + interval '7 days 2 hours', 1),
    ('20000000-0000-0000-0000-000000000002', 'Infostand', now() - interval '7 days', now() - interval '7 days' + interval '3 hours', 3)
$$, 'board: publishes tasks');
select pg_temp.act_as('d', 'aal1');
select throws_ok($$
  insert into public.volunteer_tasks (title_de, starts_at, ends_at, needed)
  values ('x', now() + interval '1 day', now() + interval '1 day 1 hour', 1)
$$, '42501', null, 'board without second factor: cannot publish');

-- Members.
select pg_temp.act_as('a', 'aal1');
-- Only the tasks of this test: the demo data may hold others.
select is((select count(*) from public.volunteer_tasks where id::text like '20000000-%'), 2::bigint, 'member: sees the tasks');
select throws_ok($$
  insert into public.volunteer_tasks (title_de, starts_at, ends_at, needed)
  values ('x', now() + interval '1 day', now() + interval '1 day 1 hour', 1)
$$, '42501', null, 'member: cannot publish');
select throws_ok($$
  insert into public.volunteer_signups (task_id, member_id)
  values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-00000000000a')
$$, '42501', null, 'member: cannot write a signup directly');
select is(public.volunteer_sign_up('20000000-0000-0000-0000-000000000001'), 'signed_up', 'member: signs up');
select is(public.volunteer_sign_up('20000000-0000-0000-0000-000000000001'), 'signed_up', 'signing up twice changes nothing');
select is(public.volunteer_sign_up('20000000-0000-0000-0000-000000000002'), 'closed', 'a task that has started is closed');
select is(public.volunteer_sign_up(gen_random_uuid()), 'not_found', 'unknown task');

select pg_temp.act_as('b', 'aal1');
select is(public.volunteer_sign_up('20000000-0000-0000-0000-000000000001'), 'full', 'no more helpers than needed');
select is((select count(*) from public.volunteer_signups), 0::bigint, 'member: does not see the signups of others');
select is((select taken from public.volunteer_task_counts() where task_id = '20000000-0000-0000-0000-000000000001'),
  1, 'member: sees how many help');

select pg_temp.act_as('c', 'aal1');
select is(public.volunteer_sign_up('20000000-0000-0000-0000-000000000001'), 'not_member', 'applicant: cannot sign up');
select is((select count(*) from public.volunteer_tasks), 0::bigint, 'applicant: sees no task');

select pg_temp.act_as('a', 'aal1');
select ok(public.volunteer_sign_off('20000000-0000-0000-0000-000000000001'), 'member: signs off before the start');

-- Hours: recorded by the board, not by the member.
reset role;
insert into public.volunteer_signups (task_id, member_id)
values ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-00000000000a');
set local role authenticated;
select is_empty($$ update public.volunteer_signups set hours = 3 returning task_id $$, 'member: cannot record hours');
select pg_temp.act_as('d', 'aal2');
select isnt_empty($$ update public.volunteer_signups set hours = 3
  where task_id = '20000000-0000-0000-0000-000000000002' returning task_id $$, 'board: records hours');
select is_empty($$ delete from public.volunteer_tasks where id = '20000000-0000-0000-0000-000000000002' returning id $$,
  'board: a task with helpers is not deleted (it is cancelled)');

select * from finish();
rollback;
