-- Card #83: sign up and sign off, with the number of places. Rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(19);

-- Mia and Ben are members, Paul has only applied.
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-00000000000' || v.n)::uuid, lower(v.name) || '@test.local', 'authenticated', 'authenticated'
from (values ('a', 'Mia'), ('b', 'Ben'), ('c', 'Paul')) as v(n, name);
insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, ('00000000-0000-0000-0000-00000000000' || v.n)::uuid,
  v.name, 'Test', lower(v.name) || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'worker'), 2026,
  (select id from public.admission_statuses where code = v.admission), now()
from (values ('a', 'Mia', 'admitted'), ('b', 'Ben', 'admitted'), ('c', 'Paul', 'pending')) as v(n, name, admission);

-- 1: one place. 2: no limit, members only. 3: draft. 4: cancelled. 5: started.
insert into public.events (id, category_id, title_de, starts_at, is_public, capacity, status_id)
select ('40000000-0000-0000-0000-00000000000' || v.n)::uuid, (select id from public.event_categories where code = 'sport'),
  'Test ' || v.n, v.starts_at::timestamptz, v.n <> 2, v.capacity, (select id from public.event_statuses where code = v.status)
from (values
  (1, '2090-01-01', 1, 'published'), (2, '2090-01-01', null, 'published'), (3, '2090-01-01', null, 'draft'),
  (4, '2090-01-01', null, 'cancelled'), (5, '2020-01-01', null, 'published')
) as v(n, starts_at, capacity, status);

create function pg_temp.act_as(n text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000000' || n, 'aal', 'aal1')::text, true);
end $$;
create function pg_temp.sign_up(n integer) returns text language sql as $$
  select public.register_for_event(('40000000-0000-0000-0000-00000000000' || n)::uuid);
$$;
create function pg_temp.sign_off(n integer) returns boolean language sql as $$
  select public.cancel_event_registration(('40000000-0000-0000-0000-00000000000' || n)::uuid);
$$;

set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok('select pg_temp.sign_up(1)', '42501', null, 'a visitor cannot use the members'' function');

set local role authenticated;
select pg_temp.act_as('c');
select is(pg_temp.sign_up(1), 'not_member', 'an applicant cannot sign up');

select pg_temp.act_as('a');
select is(pg_temp.sign_up(1), 'registered', 'Mia gets the only place');
select is(pg_temp.sign_up(1), 'registered', 'a second click changes nothing');
select is(pg_temp.sign_up(2), 'registered', 'members'' event without limit');
select is(pg_temp.sign_up(3), 'not_found', 'a draft does not exist for members');
select is(pg_temp.sign_up(4), 'closed', 'cancelled event');
select is(pg_temp.sign_up(5), 'closed', 'event that has started');
select is(pg_temp.sign_up(9), 'not_found', 'unknown event');
select is((select count(*)::integer from public.registrations), 2, 'Mia sees her two registrations');
select throws_ok($$insert into public.registrations (event_id, member_id, status_id, consent_at) values (
  '40000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-00000000000a',
  (select id from public.registration_statuses where code = 'confirmed'), now())$$,
  '42501', null, 'no way around the function');

select pg_temp.act_as('b');
select is(pg_temp.sign_up(1), 'full', 'no place left for Ben');
select is(pg_temp.sign_off(1), false, 'Ben cannot cancel the place of Mia');
select is((select count(*)::integer from public.registrations), 0, 'Ben does not see who comes');

select pg_temp.act_as('a');
select is(pg_temp.sign_off(1), true, 'Mia signs off');
select is(pg_temp.sign_off(1), false, 'only once');

select pg_temp.act_as('b');
select is(pg_temp.sign_up(1), 'registered', 'Ben gets the free place');
select pg_temp.act_as('a');
select is(pg_temp.sign_up(1), 'full', 'Mia cannot take it back');
select pg_temp.act_as('b');
select pg_temp.sign_off(1);
select pg_temp.act_as('a');
select is(pg_temp.sign_up(1), 'registered', 'after signing off one can sign up again');

select * from finish();
rollback;
