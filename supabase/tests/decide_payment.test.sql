-- Card #87: confirming and rejecting payments, role by role.
-- Run with: npm run db:test. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(17);

-- Anna and Ben are members, Tina is the treasurer, Sam is on the board (sport).
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-00000000000a', 'anna@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000c', 'tina@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000d', 'sam@test.local', 'authenticated', 'authenticated');

insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select v.id::uuid, v.auth_id::uuid, v.name, 'Test', lower(v.name) || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'worker'), 2025,
  (select id from public.admission_statuses where code = 'admitted'), now()
from (values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'Anna'),
  ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'Ben'),
  ('10000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000c', 'Tina'),
  ('10000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000d', 'Sam')
) as v(id, auth_id, name);

insert into public.board_roles (member_id, role_id, starts_on) values
  ('10000000-0000-0000-0000-00000000000c', (select id from public.board_role_types where code = 'treasurer'), '2026-01-01'),
  ('10000000-0000-0000-0000-00000000000d', (select id from public.board_role_types where code = 'sport'), '2026-01-01');

-- Ben already has an unpaid row for 2026, Anna has none.
insert into public.memberships (member_id, fiscal_year, amount_due) values
  ('10000000-0000-0000-0000-00000000000b', 2026, 25);

insert into public.payments (id, member_id, fiscal_year, method_id, amount, paid_on, state_id)
select v.id::uuid, v.member_id::uuid, v.fiscal_year, (select id from public.payment_methods where code = 'paypal'), 30, '2026-12-01',
  (select id from public.payment_states where code = 'declared')
from (values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-00000000000a', 2026),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-00000000000b', 2026),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-00000000000a', 2025)
) as v(id, member_id, fiscal_year);

-- Who may not decide
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok($$select public.decide_payment('20000000-0000-0000-0000-000000000001', true)$$, '42501', null,
  'visitor: cannot call the function');

reset role; set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated", "aal": "aal2"}', true);
select throws_ok($$select public.decide_payment('20000000-0000-0000-0000-000000000001', true)$$, '42501', null,
  'member: cannot confirm their own payment');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000d", "role": "authenticated", "aal": "aal2"}', true);
select throws_ok($$select public.decide_payment('20000000-0000-0000-0000-000000000001', true)$$, '42501', null,
  'board member who is not treasurer or chair: cannot confirm');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated", "aal": "aal1"}', true);
select throws_ok($$select public.decide_payment('20000000-0000-0000-0000-000000000001', true)$$, '42501', null,
  'treasurer without the second factor: cannot confirm');

-- Treasurer
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated", "aal": "aal2"}', true);
select is(public.decide_payment('20000000-0000-0000-0000-000000000001', true), 'confirmed', 'treasurer: confirms a payment');
select is(public.decide_payment('20000000-0000-0000-0000-000000000002', true), 'confirmed', 'treasurer: confirms a second payment');
select is(public.decide_payment('20000000-0000-0000-0000-000000000003', false), 'rejected', 'treasurer: rejects a payment');
select is(public.decide_payment('20000000-0000-0000-0000-000000000001', false), 'not_open', 'a decision is final');
select is(public.decide_payment('20000000-0000-0000-0000-000000000003', true), 'not_open', 'a rejected payment cannot be confirmed');
select is(public.decide_payment('20000000-0000-0000-0000-0000000000ff', true), 'not_open', 'unknown payment');
select throws_ok($$select public.decide_payment('20000000-0000-0000-0000-000000000001', null)$$, '22004', null, 'a decision is required');

reset role;
select ok((select paid and paid_at is not null and amount_due = 30 from public.memberships
  where member_id = '10000000-0000-0000-0000-00000000000a' and fiscal_year = 2026),
  'confirmed: the paid year is created when it does not exist');
select ok((select paid and amount_due = 25 from public.memberships
  where member_id = '10000000-0000-0000-0000-00000000000b' and fiscal_year = 2026),
  'confirmed: the existing year becomes paid and keeps its amount due');
select is((select count(*) from public.memberships
  where member_id = '10000000-0000-0000-0000-00000000000a' and fiscal_year = 2025), 0::bigint,
  'rejected: the year is not paid');
select is((select confirmed_by from public.payments where id = '20000000-0000-0000-0000-000000000001'),
  '00000000-0000-0000-0000-00000000000c'::uuid, 'the payment records who decided');
select is((select count(*) from public.audit_log where actor = '00000000-0000-0000-0000-00000000000c'
  and table_name = 'payments' and action = 'update'), 3::bigint, 'the audit log records the three decisions');

-- A wrong amount, confirmed all the same: what was due stays the fee.
insert into public.payments (id, member_id, fiscal_year, method_id, amount, paid_on, state_id)
select '20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-00000000000d', 2026, m.id, 5, '2026-12-01', s.id
from public.payment_methods m, public.payment_states s where m.code = 'paypal' and s.code = 'declared';
set local role authenticated;
select public.decide_payment('20000000-0000-0000-0000-000000000004', true);
reset role;
select is((select amount_due from public.memberships where member_id = '10000000-0000-0000-0000-00000000000d' and fiscal_year = 2026),
  (select (value ->> 'amount')::numeric from public.settings where key = 'fee.worker'), 'the amount due is the fee, not the declared amount');

select * from finish();
rollback;
