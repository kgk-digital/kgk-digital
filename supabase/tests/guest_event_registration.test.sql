-- Card #72: guests sign up for public events, only through the server.
-- Run with: npm run db:test. Rolled back at the end.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(18);

-- 1: public, one place. 2: members only. 3: draft. 4: cancelled. 5: started.
-- 6: public, no limit.
insert into public.events (id, category_id, title_de, starts_at, is_public, capacity, status_id)
select ('40000000-0000-0000-0000-00000000000' || v.n)::uuid, (select id from public.event_categories where code = 'sport'),
  'Test ' || v.n, v.starts_at::timestamptz, v.is_public, v.capacity, (select id from public.event_statuses where code = v.status)
from (values
  (1, '2090-01-01', true, 1, 'published'), (2, '2090-01-01', false, null, 'published'),
  (3, '2090-01-01', true, null, 'draft'), (4, '2090-01-01', true, null, 'cancelled'),
  (5, '2020-01-01', true, null, 'published'), (6, '2090-01-01', true, null, 'published')
) as v(n, starts_at, is_public, capacity, status);

create function pg_temp.sign_up(n integer, name text, email text) returns text language sql as $$
  select public.register_guest_for_event(('40000000-0000-0000-0000-00000000000' || n)::uuid, name, email);
$$;

-- Visitors and members never call it themselves: the server checks Turnstile
-- and the limit per IP first.
set local role anon;
select throws_ok($$select pg_temp.sign_up(6, 'Eva', 'eva@test.local')$$, '42501', null, 'a visitor cannot call it directly');
set local role authenticated;
select throws_ok($$select pg_temp.sign_up(6, 'Eva', 'eva@test.local')$$, '42501', null, 'a signed-in member cannot call it directly');

set local role service_role;
select is(pg_temp.sign_up(1, 'Eva', 'Eva@Test.local '), 'registered', 'Eva gets the only place');
select is(pg_temp.sign_up(1, 'Eva', 'eva@test.local'), 'already', 'the same e-mail again, in other letters');
select is(pg_temp.sign_up(1, 'Tom', 'tom@test.local'), 'full', 'no place left');
select is(pg_temp.sign_up(2, 'Tom', 'tom@test.local'), 'not_found', 'members-only event');
select is(pg_temp.sign_up(3, 'Tom', 'tom@test.local'), 'not_found', 'draft');
select is(pg_temp.sign_up(4, 'Tom', 'tom@test.local'), 'closed', 'cancelled event');
select is(pg_temp.sign_up(5, 'Tom', 'tom@test.local'), 'closed', 'event that has started');
select is(pg_temp.sign_up(9, 'Tom', 'tom@test.local'), 'not_found', 'unknown event');
select is(pg_temp.sign_up(6, 'Tom', 'tom@test.local'), 'registered', 'event without limit');
select throws_ok($$select pg_temp.sign_up(6, '   ', 'ann@test.local')$$, '22023', null, 'a name is required');
select throws_ok($$select pg_temp.sign_up(6, 'Ann', 'not-an-address')$$, '22023', null, 'an e-mail address is required');

select results_eq(
  $$select guest_name, guest_email, member_id is null from public.registrations
    where event_id = '40000000-0000-0000-0000-000000000001'$$,
  $$values ('Eva'::text, 'eva@test.local'::text, true)$$,
  'saved as a guest, e-mail in small letters'
);

-- Cancelled by the board: the guest can sign up again, still one row.
update public.registrations set status_id = (select id from public.registration_statuses where code = 'cancelled')
where event_id = '40000000-0000-0000-0000-000000000001';
select is(pg_temp.sign_up(1, 'Eva M.', 'eva@test.local'), 'registered', 'signed up again after a cancellation');
select is(
  (select count(*)::integer from public.registrations where event_id = '40000000-0000-0000-0000-000000000001'),
  1,
  'still one row for Eva'
);

-- Guests of an event that is over for more than 30 days are deleted at night
-- (privacy notice, section 6); guests of events to come stay.
reset role;
insert into public.registrations (event_id, guest_name, guest_email, status_id, consent_at)
values ('40000000-0000-0000-0000-000000000005', 'Old', 'old@test.local',
  (select id from public.registration_statuses where code = 'confirmed'), now());
select public.delete_past_guest_registrations();
select is(
  (select count(*)::integer from public.registrations where event_id = '40000000-0000-0000-0000-000000000005'),
  0,
  'guests of an event over for more than 30 days are deleted'
);
select is(
  (select count(*)::integer from public.registrations where member_id is null),
  2,
  'guests of events to come stay'
);

select * from finish();
rollback;
