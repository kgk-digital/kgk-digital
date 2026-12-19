-- Card #89: number of places taken, and who sees which event. Rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(9);

-- Mia is a member, Vera the vice chair, Paul has only applied.
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-00000000000' || v.n)::uuid, lower(v.name) || '@test.local', 'authenticated', 'authenticated'
from (values ('a', 'Mia'), ('b', 'Vera'), ('c', 'Paul')) as v(n, name);
insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, ('00000000-0000-0000-0000-00000000000' || v.n)::uuid,
  v.name, 'Test', lower(v.name) || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'worker'), 2026,
  (select id from public.admission_statuses where code = v.admission), now()
from (values ('a', 'Mia', 'admitted'), ('b', 'Vera', 'admitted'), ('c', 'Paul', 'pending')) as v(n, name, admission);
insert into public.board_roles (member_id, role_id, starts_on) values
  ('10000000-0000-0000-0000-00000000000b', (select id from public.board_role_types where code = 'vice'), '2026-01-01');

-- 1 public, 2 members only, 3 public draft.
insert into public.events (id, category_id, title_de, starts_at, is_public, status_id)
select ('40000000-0000-0000-0000-00000000000' || v.n)::uuid, (select id from public.event_categories where code = 'sport'),
  'Test ' || v.n, '2090-01-01', v.is_public, (select id from public.event_statuses where code = v.status)
from (values (1, true, 'published'), (2, false, 'published'), (3, true, 'draft')) as v(n, is_public, status);

-- Event 1: one confirmed, one pending, one cancelled, one on the waiting list.
insert into public.registrations (event_id, guest_name, guest_email, status_id, consent_at)
select '40000000-0000-0000-0000-000000000001', s.code, s.code || '@test.local', s.id, now()
from public.registration_statuses s;

create function pg_temp.act_as(n text, aal text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000000' || n, 'aal', aal)::text, true);
end $$;
create function pg_temp.seen() returns text language sql as $$
  select coalesce(string_agg(right(event_id::text, 1) || ':' || taken, ' ' order by event_id), '')
  from public.event_registration_counts() where event_id::text like '40000000-%';
$$;

set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select is(pg_temp.seen(), '1:2', 'a visitor sees the number for public events; cancelled and waiting do not count');
select is_empty('select 1 from public.registrations', 'a visitor sees no registration');

set local role authenticated;
select pg_temp.act_as('c', 'aal1');
select is(pg_temp.seen(), '1:2', 'an applicant sees public events only');
select pg_temp.act_as('a', 'aal1');
select is(pg_temp.seen(), '1:2 2:0', 'a member also sees the members'' events');
select is_empty('select 1 from public.registrations', 'a member does not see who else comes');
select throws_ok($$insert into public.events (category_id, title_de, starts_at, status_id) values (
  (select id from public.event_categories limit 1), 'X', now(), (select id from public.event_statuses limit 1))$$,
  '42501', null, 'a member creates no event');

select pg_temp.act_as('b', 'aal1');
select is(pg_temp.seen(), '1:2 2:0', 'without second factor the vice chair sees no draft');
select pg_temp.act_as('b', 'aal2');
select is(pg_temp.seen(), '1:2 2:0 3:0', 'the board also sees drafts');
select is((select count(*)::integer from public.registrations where event_id = '40000000-0000-0000-0000-000000000001'), 4,
  'the vice chair sees the registrations');

select * from finish();
rollback;
