-- Card #62: Row Level Security and audit trail, tested role by role.
-- Run with `npm run db:test` (local Supabase must be running). Everything
-- happens inside a transaction that is rolled back: no test data is left.
--
-- How a role is played: `set local role` picks the database role (anon or
-- authenticated) and request.jwt.claims holds what the access token would
-- say: who (sub) and with which factor (aal). auth.uid() and auth.jwt() read it.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(39);

-- ---------------------------------------------------------------------------
-- Test data (as the database owner: RLS does not apply).
-- Counts only look at these rows (e-mails @test.local), so the tests pass on
-- a local database that already holds other data.
-- Anna and Ben are members, Tina is the treasurer, Sam is on the board (sport),
-- Pat is the chair.
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-00000000000a', 'anna@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000c', 'tina@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000d', 'sam@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000e', 'pat@test.local', 'authenticated', 'authenticated');

insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select v.id, v.auth_user_id, v.first_name, 'Test', v.email, '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'worker'), 2025,
  (select id from public.admission_statuses where code = 'admitted'), now()
from (values
  ('10000000-0000-0000-0000-00000000000a'::uuid, '00000000-0000-0000-0000-00000000000a'::uuid, 'Anna', 'anna@test.local'),
  ('10000000-0000-0000-0000-00000000000b'::uuid, '00000000-0000-0000-0000-00000000000b'::uuid, 'Ben', 'ben@test.local'),
  ('10000000-0000-0000-0000-00000000000c'::uuid, '00000000-0000-0000-0000-00000000000c'::uuid, 'Tina', 'tina@test.local'),
  ('10000000-0000-0000-0000-00000000000d'::uuid, '00000000-0000-0000-0000-00000000000d'::uuid, 'Sam', 'sam@test.local'),
  ('10000000-0000-0000-0000-00000000000e'::uuid, '00000000-0000-0000-0000-00000000000e'::uuid, 'Pat', 'pat@test.local')
) as v(id, auth_user_id, first_name, email);

insert into public.memberships (member_id, fiscal_year, amount_due) values
  ('10000000-0000-0000-0000-00000000000a', 2026, 30),
  ('10000000-0000-0000-0000-00000000000b', 2026, 30);

insert into public.board_roles (member_id, role_id, starts_on)
values
  ('10000000-0000-0000-0000-00000000000c',
    (select id from public.board_role_types where code = 'treasurer'), '2026-01-01'),
  ('10000000-0000-0000-0000-00000000000d',
    (select id from public.board_role_types where code = 'sport'), '2026-01-01'),
  ('10000000-0000-0000-0000-00000000000e',
    (select id from public.board_role_types where code = 'president'), '2026-01-01');

-- The chair tests need Pat to be the only current chair. A local database may
-- hold demo data (supabase/seed): its chair mandates are removed here, inside
-- the transaction, so the rollback at the end brings them back.
delete from public.board_roles br
using public.board_role_types t
where t.id = br.role_id
  and t.code = 'president'
  and br.member_id <> '10000000-0000-0000-0000-00000000000e';
-- ---------------------------------------------------------------------------
-- Visitor (not signed in)
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);

select is((select count(*) from public.fee_categories), 2::bigint,
  'visitor: reads the fee categories (public membership form)');
select is((select count(*) from public.members), 0::bigint,
  'visitor: sees no member');
select is((select count(*) from public.board_roles), 0::bigint,
  'visitor: sees no board mandate');

-- ---------------------------------------------------------------------------
-- Anna, member (e-mail link only: aal1)
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated", "aal": "aal1"}', true);

select results_eq('select first_name from public.members', array['Anna'],
  'member: sees only her own record');
select is((select count(*) from public.memberships), 1::bigint,
  'member: sees only her own membership');
select is((select count(*) from public.board_roles where member_id = '10000000-0000-0000-0000-00000000000c'), 1::bigint,
  'member: sees who is on the board');

select lives_ok($$ update public.members set phone = '0631 123456' where first_name = 'Anna' $$,
  'member: can change her phone number');
select throws_ok(
  $$ update public.members set admission_status_id = (select id from public.admission_statuses where code = 'pending') where first_name = 'Anna' $$,
  '42501', 'Only the chair or the secretary can change these fields',
  'member: cannot change her admission status');
select is_empty($$ update public.members set phone = 'x' where first_name = 'Ben' returning id $$,
  'member: cannot change another member');

select lives_ok($$
  insert into public.payments (member_id, fiscal_year, method_id, amount, paid_on, state_id)
  values ('10000000-0000-0000-0000-00000000000a', 2026,
    (select id from public.payment_methods where code = 'bank_transfer'), 30, '2026-12-01',
    (select id from public.payment_states where code = 'declared'))
$$, 'member: can declare her own payment');
select throws_ok($$
  insert into public.payments (member_id, fiscal_year, method_id, amount, paid_on, state_id)
  values ('10000000-0000-0000-0000-00000000000b', 2026,
    (select id from public.payment_methods where code = 'bank_transfer'), 30, '2026-12-01',
    (select id from public.payment_states where code = 'declared'))
$$, '42501', null, 'member: cannot declare a payment for someone else');
select throws_ok($$
  insert into public.payments (member_id, fiscal_year, method_id, amount, paid_on, state_id)
  values ('10000000-0000-0000-0000-00000000000a', 2026,
    (select id from public.payment_methods where code = 'bank_transfer'), 30, '2026-12-01',
    (select id from public.payment_states where code = 'confirmed'))
$$, '42501', null, 'member: cannot declare a payment as already confirmed');
select is_empty($$
  update public.payments set state_id = (select id from public.payment_states where code = 'confirmed') returning id
$$, 'member: cannot confirm her own payment');

select is((select count(*) from public.audit_log), 0::bigint,
  'member: cannot read the audit log');
select throws_ok($$ insert into public.audit_log (table_name, action) values ('members', 'delete') $$,
  '42501', null, 'member: cannot write to the audit log');

-- ---------------------------------------------------------------------------
-- Tina, treasurer, signed in with the e-mail link only (aal1)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated", "aal": "aal1"}', true);

select is((select count(*) from public.members), 1::bigint,
  'board without 2FA: only a member (sees her own record only)');

-- ---------------------------------------------------------------------------
-- Sam, board member for sport, with the second factor (aal2): reads the
-- members and manages memberships, but neither reads nor records payments.
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-0000-0000-00000000000d", "role": "authenticated", "aal": "aal2"}', true);

select is((select count(*) from public.payments), 0::bigint,
  'board, not treasurer: does not see the payments of others');
select is((select count(*) from public.audit_log where table_name = 'payments'), 0::bigint,
  'board, not treasurer: does not see the payment entries of the audit trail');
select throws_ok($$
  insert into public.payments (member_id, fiscal_year, method_id, amount, paid_on, state_id)
  values ('10000000-0000-0000-0000-00000000000b', 2026,
    (select id from public.payment_methods where code = 'bank_transfer'), 30, '2026-12-01',
    (select id from public.payment_states where code = 'declared'))
$$, '42501', null, 'board, not treasurer: cannot record a payment, not even as declared');
select throws_ok($$
  insert into public.payments (member_id, fiscal_year, method_id, amount, paid_on, state_id, confirmed_by, confirmed_at)
  values ('10000000-0000-0000-0000-00000000000b', 2026,
    (select id from public.payment_methods where code = 'bank_transfer'), 30, '2026-12-01',
    (select id from public.payment_states where code = 'confirmed'),
    '00000000-0000-0000-0000-00000000000d', now())
$$, '42501', null, 'board, not treasurer: cannot insert a confirmed payment');
select throws_ok($$
  update public.memberships set paid = true, paid_at = now()
  where member_id = '10000000-0000-0000-0000-00000000000b'
$$, '42501', 'Only the treasurer or the chair can mark a membership as paid',
  'board, not treasurer: cannot set a membership to paid');
select throws_ok($$
  insert into public.memberships (member_id, fiscal_year, amount_due, paid, paid_at)
  values ('10000000-0000-0000-0000-00000000000b', 2027, 30, true, now())
$$, '42501', 'Only the treasurer or the chair can mark a membership as paid',
  'board, not treasurer: cannot insert a paid membership');
select isnt_empty($$
  update public.memberships set amount_due = 15
  where member_id = '10000000-0000-0000-0000-00000000000b' returning id
$$, 'board: can still change the amount due');

-- ---------------------------------------------------------------------------
-- Tina, treasurer, with the second factor (aal2)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated", "aal": "aal2"}', true);

select is((select count(*) from public.members where email like '%@test.local'), 5::bigint,
  'board with 2FA: sees every member');
select isnt_empty($$
  update public.payments set state_id = (select id from public.payment_states where code = 'confirmed'),
    confirmed_by = '00000000-0000-0000-0000-00000000000c', confirmed_at = now()
  where member_id = '10000000-0000-0000-0000-00000000000a' returning id
$$, 'treasurer: can confirm a payment');
select isnt_empty($$
  update public.memberships set paid = true, paid_at = now()
  where member_id = '10000000-0000-0000-0000-00000000000a' returning id
$$, 'treasurer: can set a membership to paid');
select lives_ok($$
  insert into public.payments (member_id, fiscal_year, method_id, amount, paid_on, state_id, confirmed_by, confirmed_at)
  values ('10000000-0000-0000-0000-00000000000b', 2026,
    (select id from public.payment_methods where code = 'bank_transfer'), 30, '2026-12-01',
    (select id from public.payment_states where code = 'confirmed'),
    '00000000-0000-0000-0000-00000000000c', now())
$$, 'treasurer: can record a payment as confirmed');
select ok((select count(*) from public.audit_log) > 0,
  'board with 2FA: reads the audit log');
select is_empty($$ delete from public.members where first_name = 'Ben' returning id $$,
  'treasurer: cannot delete a member');
select throws_ok($$
  insert into public.board_roles (member_id, role_id, starts_on)
  values ('10000000-0000-0000-0000-00000000000a', (select id from public.board_role_types where code = 'sport'), '2026-12-01')
$$, '42501', null, 'treasurer: cannot appoint board members (chair only)');
select throws_ok($$ delete from public.audit_log $$, '42501', null,
  'board: cannot delete audit entries');

-- ---------------------------------------------------------------------------
-- What the audit trail recorded (as the database owner again)
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '', true);

select ok(exists (
  select 1 from public.audit_log
  where table_name = 'members' and action = 'update'
    and actor = '00000000-0000-0000-0000-00000000000a'
    and before ->> 'phone' is null and after ->> 'phone' = '0631 123456'
), 'audit: records who changed the phone number, with the value before and after');
select ok(exists (
  select 1 from public.audit_log
  where table_name = 'payments' and action = 'update'
    and actor = '00000000-0000-0000-0000-00000000000c'
), 'audit: records the treasurer confirming the payment');
select is((select count(*) from public.audit_log where table_name = 'members' and action = 'insert' and after ->> 'email' like '%@test.local'), 5::bigint,
  'audit: records the 5 new members');

-- ---------------------------------------------------------------------------
-- Pat, chair, with the second factor (aal2)
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-0000-0000-00000000000e", "role": "authenticated", "aal": "aal2"}', true);

select is_empty($$ delete from public.members where first_name = 'Ben' returning id $$,
  'chair: cannot delete a member either (records are anonymised instead)');
select lives_ok($$
  insert into public.board_roles (member_id, role_id, starts_on)
  values ('10000000-0000-0000-0000-00000000000a', (select id from public.board_role_types where code = 'culture'), '2026-12-01')
$$, 'chair: can appoint board members');
select throws_ok($$
  update public.board_roles set ends_on = current_date - 1
  where member_id = '10000000-0000-0000-0000-00000000000e'
$$, '23514', 'The association must keep a current chair',
  'chair: cannot end the last current chair mandate');
select lives_ok($$
  insert into public.board_roles (member_id, role_id, starts_on)
  values ('10000000-0000-0000-0000-00000000000b', (select id from public.board_role_types where code = 'president'), current_date)
$$, 'chair: can record the next chair');
select lives_ok($$
  update public.board_roles set ends_on = current_date - 1
  where member_id = '10000000-0000-0000-0000-00000000000e'
$$, 'chair: can end the old mandate once a new chair is recorded');
reset role;
select set_config('request.jwt.claims', '', true);

select * from finish();
rollback;
