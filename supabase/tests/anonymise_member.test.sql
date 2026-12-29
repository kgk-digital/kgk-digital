-- Card #124: erasure of a member on request (GDPR Art. 17).
-- Run with: npm run db:test. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(26);

-- Sara: secretary general. Tom: treasurer. Lea: member who asks for erasure.
-- Ben: member with a mandate. Max: former treasurer, mandate ended.
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-00000000000' || v.n)::uuid, v.n || '@test.local', 'authenticated', 'authenticated'
from (values ('1'), ('2'), ('a'), ('b'), ('c')) as v(n);
insert into public.members (id, auth_user_id, first_name, last_name, email, phone, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, newsletter_opt_in, consent_at)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, ('00000000-0000-0000-0000-00000000000' || v.n)::uuid,
  v.name, 'Test', lower(v.name) || '@test.local', '+49 1', '1995-05-05', 'Musterstraße 1, Kaiserslautern',
  (select id from public.fee_categories where code = 'student'), public.current_fiscal_year(),
  (select id from public.admission_statuses where code = 'admitted'), true, now()
from (values ('1', 'Sara'), ('2', 'Tom'), ('a', 'Lea'), ('b', 'Ben'), ('c', 'Max')) as v(n, name);
insert into public.board_roles (member_id, role_id, starts_on)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, t.id, '2026-01-01'
from (values ('1', 'secretary'), ('2', 'treasurer'), ('b', 'sport')) as v(n, role)
join public.board_role_types t on t.code = v.role;
insert into public.board_roles (member_id, role_id, starts_on, ends_on)
values ('10000000-0000-0000-0000-00000000000c', (select id from public.board_role_types where code = 'treasurer'),
  '2024-01-01', '2025-12-31');

-- Lea paid, got an e-mail and wrote a message.
insert into public.memberships (member_id, fiscal_year, amount_due, paid, paid_at)
values ('10000000-0000-0000-0000-00000000000a', public.current_fiscal_year(), 25, true, now());
insert into public.payments (member_id, fiscal_year, method_id, amount, paid_on, state_id)
values ('10000000-0000-0000-0000-00000000000a', public.current_fiscal_year(),
  (select id from public.payment_methods where code = 'paypal'), 25, current_date,
  (select id from public.payment_states where code = 'declared'));
insert into public.email_log (template, locale, recipient_email, status_id)
values ('application-received', 'de', 'LEA@test.local', (select id from public.email_statuses where code = 'sent'));
insert into public.messages (kind, sender_name, sender_email, body, locale)
values ('contact', 'Lea Test', 'lea@test.local', 'Hallo', 'de');
-- Before joining, Lea signed up for an event as a guest.
insert into public.events (id, category_id, title_de, starts_at, is_public, status_id)
values ('20000000-0000-0000-0000-0000000000a1', (select id from public.event_categories where code = 'sport'), 'Test',
  now() + interval '7 days', true, (select id from public.event_statuses where code = 'published'));
insert into public.registrations (event_id, guest_name, guest_email, status_id, consent_at)
values ('20000000-0000-0000-0000-0000000000a1', 'Lea Test', 'Lea@Test.local',
  (select id from public.registration_statuses where code = 'confirmed'), now());

-- Max, when he was treasurer, confirmed Ben's payment and recorded his fee.
insert into public.memberships (member_id, fiscal_year, amount_due, paid, paid_at, created_by)
values ('10000000-0000-0000-0000-00000000000b', public.current_fiscal_year() - 1, 25, true, now(),
  '00000000-0000-0000-0000-00000000000c');
insert into public.payments (member_id, fiscal_year, method_id, amount, paid_on, state_id, confirmed_by, confirmed_at,
  created_by)
values ('10000000-0000-0000-0000-00000000000b', public.current_fiscal_year() - 1,
  (select id from public.payment_methods where code = 'paypal'), 25, current_date - 400,
  (select id from public.payment_states where code = 'confirmed'), '00000000-0000-0000-0000-00000000000c', now(),
  '00000000-0000-0000-0000-00000000000c');

create function pg_temp.act_as(n text, aal text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000000' || n, 'aal', aal)::text, true);
end $$;

set local role authenticated;

-- Who may do it.
select pg_temp.act_as('2', 'aal2');
select throws_ok($$ select public.anonymise_member('10000000-0000-0000-0000-00000000000a', current_date) $$,
  '42501', null, 'treasurer: may not erase');
select pg_temp.act_as('1', 'aal1');
select throws_ok($$ select public.anonymise_member('10000000-0000-0000-0000-00000000000a', current_date) $$,
  '42501', null, 'secretary without second factor: may not erase');

select pg_temp.act_as('1', 'aal2');
select is(public.anonymise_member('10000000-0000-0000-0000-00000000000a', current_date + 2) ->> 'outcome', 'bad_date',
  'a request cannot come from the future');
select is(public.anonymise_member('10000000-0000-0000-0000-00000000000b', current_date) ->> 'outcome', 'board_member',
  'a member with a mandate: end the mandate first');
select is(public.anonymise_member('10000000-0000-0000-0000-0000000000ff', current_date) ->> 'outcome', 'not_found',
  'unknown member');

select is(public.anonymise_member('10000000-0000-0000-0000-00000000000a', current_date - 3),
  jsonb_build_object('outcome', 'erased', 'authUserId', '00000000-0000-0000-0000-00000000000a'),
  'secretary erases Lea; the server deletes the login account next');
select is(public.anonymise_member('10000000-0000-0000-0000-00000000000a', current_date) ->> 'outcome', 'already',
  'twice: already erased');

reset role;
-- The record keeps no personal data.
select is((select first_name || ' ' || last_name from public.members where id = '10000000-0000-0000-0000-00000000000a'),
  'Gelöscht Gelöscht', 'name gone');
select is((select email from public.members where id = '10000000-0000-0000-0000-00000000000a'),
  'geloescht-10000000-0000-0000-0000-00000000000a@invalid', 'e-mail gone');
select is((select phone from public.members where id = '10000000-0000-0000-0000-00000000000a'), null, 'phone gone');
select is((select address || ' ' || birth_date from public.members where id = '10000000-0000-0000-0000-00000000000a'),
  'Gelöscht 1900-01-01', 'address and birth date gone');
select is((select auth_user_id from public.members where id = '10000000-0000-0000-0000-00000000000a'), null,
  'no login account any more');

-- Nothing else keeps it.
select is((select count(*)::integer from public.audit_log
  where table_name = 'members' and row_id = '10000000-0000-0000-0000-00000000000a'
    and (coalesce(before::text, '') || coalesce(after::text, '')) ilike '%lea%'), 0, 'audit trail without the data');
select is((select count(*)::integer from public.email_log where lower(recipient_email) = 'lea@test.local'), 0,
  'e-mail log without the address');
select is((select count(*)::integer from public.messages where sender_email = 'lea@test.local'), 0,
  'messages of the address deleted');
select is((select count(*)::integer from public.registrations where event_id = '20000000-0000-0000-0000-0000000000a1'), 0,
  'guest sign-ups with the address deleted');

-- What stays: the payments for the accounts, without the name.
select is((select count(*)::integer from public.payments where member_id = '10000000-0000-0000-0000-00000000000a'), 1,
  'payment kept');
select is((select count(*)::integer from public.member_status where member_id = '10000000-0000-0000-0000-00000000000a'), 0,
  'no member any more: not in the register nor the quorum');

-- The log: when, on which request, by whom.
select is((select request_received_on from public.member_erasures where member_id = '10000000-0000-0000-0000-00000000000a'),
  current_date - 3, 'erasure logged with the date of the request');
select is((select erased_by_member_id from public.member_erasures where member_id = '10000000-0000-0000-0000-00000000000a'),
  '10000000-0000-0000-0000-000000000001'::uuid, 'erasure logged with who did it');

set local role authenticated;
select pg_temp.act_as('2', 'aal2');
select is((select count(*)::integer from public.member_erasures), 0, 'treasurer does not read the log');

-- A former treasurer: after the erasure the server deletes the login account,
-- although he confirmed payments and created rows.
select pg_temp.act_as('1', 'aal2');
select is(public.anonymise_member('10000000-0000-0000-0000-00000000000c', current_date) ->> 'outcome', 'erased',
  'a former treasurer can be erased');
reset role;
select lives_ok($$ delete from auth.users where id = '00000000-0000-0000-0000-00000000000c' $$,
  'his login account can be deleted');
select is((select (confirmed_by is null and confirmed_at is not null) from public.payments
  where member_id = '10000000-0000-0000-0000-00000000000b' and fiscal_year = public.current_fiscal_year() - 1), true,
  'the payment he confirmed stays confirmed, with its date');
select is((select count(*)::integer from public.memberships
  where member_id = '10000000-0000-0000-0000-00000000000b' and fiscal_year = public.current_fiscal_year() - 1
    and created_by is null), 1, 'the fee he recorded stays');
select throws_ok($$ update public.payments set confirmed_by = '00000000-0000-0000-0000-000000000002'
  where member_id = '10000000-0000-0000-0000-00000000000a' $$, '23514', null,
  'still no confirming account without a date');

select * from finish();
rollback;
