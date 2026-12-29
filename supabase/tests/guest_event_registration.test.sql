-- Card #72: guests sign up for public events, only through the server.
-- Run with: npm run db:test. Rolled back at the end.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(30);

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
select is(pg_temp.sign_up(1, 'Tom', 'tom@test.local'), 'full', 'no place left');
select is(pg_temp.sign_up(1, 'Eva', 'eva@test.local'), 'full',
  'full: Eva gets the same answer as everyone, nobody can test who is on the list');
select is(pg_temp.sign_up(2, 'Tom', 'tom@test.local'), 'not_found', 'members-only event');
select is(pg_temp.sign_up(3, 'Tom', 'tom@test.local'), 'not_found', 'draft');
select is(pg_temp.sign_up(4, 'Tom', 'tom@test.local'), 'closed', 'cancelled event');
select is(pg_temp.sign_up(5, 'Tom', 'tom@test.local'), 'closed', 'event that has started');
select is(pg_temp.sign_up(9, 'Tom', 'tom@test.local'), 'not_found', 'unknown event');
select is(pg_temp.sign_up(6, 'Tom', 'tom@test.local'), 'registered', 'event without limit');
select is(pg_temp.sign_up(6, 'Tom', 'TOM@test.local '), 'already', 'the same e-mail again, in other letters');
select throws_ok($$select pg_temp.sign_up(6, '   ', 'ann@test.local')$$, '22023', null, 'a name is required');
select throws_ok($$select pg_temp.sign_up(6, 'Ann', 'not-an-address')$$, '22023', null, 'an e-mail address is required');
select throws_ok($$select pg_temp.sign_up(6, 'Win https://spam.example', 'ann@test.local')$$, '22023', null, 'no link in the name');
select throws_ok($$select pg_temp.sign_up(6, 'Visit WWW.spam.example', 'ann@test.local')$$, '22023', null, 'no www address in the name');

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
-- (privacy notice, section 6), with the log line of their confirmation e-mail;
-- guests of events to come stay.
reset role;
insert into public.registrations (event_id, guest_name, guest_email, status_id, consent_at)
values ('40000000-0000-0000-0000-000000000005', 'Old', 'old@test.local',
  (select id from public.registration_statuses where code = 'confirmed'), now());
insert into public.email_log (template, locale, recipient_email, status_id, sent_at, created_at)
select 'event-registration', 'de', v.email, (select id from public.email_statuses where code = 'sent'), now(), v.created_at::timestamptz
from (values ('Old@test.local', now()::text), ('tom@test.local', now()::text), ('ancient@test.local', '2020-01-01')) as v(email, created_at);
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
select results_eq(
  $$select recipient_email from public.email_log where template = 'event-registration' order by 1$$,
  $$values ('tom@test.local'::text)$$,
  'the log line of a deleted guest goes too, and every line older than 13 months'
);

-- The board removes a guest who withdraws (GDPR Art. 7 and 17).
-- Bea is on the board (sport), Max is a member without a role.
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-00000000000' || v.n)::uuid, lower(v.name) || '@test.local', 'authenticated', 'authenticated'
from (values ('a', 'Bea'), ('b', 'Max')) as v(n, name);
insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, ('00000000-0000-0000-0000-00000000000' || v.n)::uuid,
  v.name, 'Test', lower(v.name) || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'worker'), 2026,
  (select id from public.admission_statuses where code = 'admitted'), now()
from (values ('a', 'Bea'), ('b', 'Max')) as v(n, name);
insert into public.board_roles (member_id, role_id, starts_on)
values ('10000000-0000-0000-0000-00000000000a', (select id from public.board_role_types where code = 'sport'), '2026-01-01');
insert into public.registrations (event_id, member_id, status_id, consent_at)
values ('40000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-00000000000b',
  (select id from public.registration_statuses where code = 'confirmed'), now());

create function pg_temp.act_as(n text, aal text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000000' || n, 'aal', aal)::text, true);
end $$;
-- Id of Tom's registration, kept for the calls below whatever the role sees.
select set_config('test.tom', (select id::text from public.registrations
  where guest_email = 'tom@test.local' and event_id = '40000000-0000-0000-0000-000000000006'), true);

set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok($$select public.remove_guest_registration(current_setting('test.tom')::uuid)$$,
  '42501', null, 'a visitor cannot remove a guest');

set local role authenticated;
select pg_temp.act_as('b', 'aal2');
select throws_ok($$select public.remove_guest_registration(current_setting('test.tom')::uuid)$$,
  '42501', null, 'a member without a board role cannot remove a guest');
select pg_temp.act_as('a', 'aal1');
select throws_ok($$select public.remove_guest_registration(current_setting('test.tom')::uuid)$$,
  '42501', null, 'the board needs the second factor');

select pg_temp.act_as('a', 'aal2');
select is(public.remove_guest_registration(current_setting('test.tom')::uuid), true, 'the board removes Tom');
select is(public.remove_guest_registration(current_setting('test.tom')::uuid), false, 'only once');
select is(
  public.remove_guest_registration((select id from public.registrations where member_id = '10000000-0000-0000-0000-00000000000b')),
  false,
  'not for members: they sign off themselves'
);

reset role;
select is(
  (select count(*)::integer from public.registrations where guest_email = 'tom@test.local'),
  0,
  'Tom''s name and address are deleted'
);
select is(
  (select count(*)::integer from public.email_log where recipient_email = 'tom@test.local'),
  0,
  'and the log line of his confirmation e-mail'
);

select * from finish();
rollback;
