-- Card #118: what a member may declare as paid, when they call the API directly.
-- Run with: npm run db:test. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(13);

-- Years are relative to today. Anna: one year late. Ben: excluded (3 unpaid
-- years). Cleo: applied. Hugo: honorary. All workers.
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-00000000000' || v.n)::uuid, lower(v.name) || '@test.local', 'authenticated', 'authenticated'
from (values ('a', 'Anna'), ('b', 'Ben'), ('c', 'Cleo'), ('d', 'Hugo')) as v(n, name);
insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, is_honorary, consent_at)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, ('00000000-0000-0000-0000-00000000000' || v.n)::uuid,
  v.name, 'Test', lower(v.name) || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'worker'), public.current_fiscal_year() - v.years,
  (select id from public.admission_statuses where code = v.admission), v.name = 'Hugo', now()
from (values ('a', 'Anna', 1, 'admitted'), ('b', 'Ben', 3, 'admitted'), ('c', 'Cleo', 0, 'pending'), ('d', 'Hugo', 1, 'admitted'))
  as v(n, name, years, admission);
update public.settings set value = '{"amount": 30, "currency": "EUR"}' where key = 'fee.worker';
update public.settings set value = 'null' where key = 'fee.due_date';

create function pg_temp.act_as(n text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000000' || n, 'aal', 'aal1')::text, true);
end $$;
-- Declares a payment of the member n for the fiscal year "years" from now.
create function pg_temp.declare_fee(n text, years integer, amount numeric) returns void language sql as $$
  insert into public.payments (member_id, fiscal_year, method_id, amount, paid_on, state_id)
  select ('10000000-0000-0000-0000-00000000000' || n)::uuid, public.current_fiscal_year() + years, m.id, amount, current_date, s.id
  from public.payment_methods m, public.payment_states s where m.code = 'paypal' and s.code = 'declared';
$$;

set local role authenticated;
select pg_temp.act_as('a');
select throws_ok($$select pg_temp.declare_fee('a', 0, 0.01)$$, '42501', null, 'a wrong amount is refused');
select throws_ok($$select pg_temp.declare_fee('a', 0, 25)$$, '42501', null, 'so is the fee of another category');
select throws_ok($$select pg_temp.declare_fee('a', 1, 30)$$, '42501', null, 'so is a future year');
select throws_ok($$select pg_temp.declare_fee('a', -2, 30)$$, '42501', null, 'so is a year before joining');
select throws_ok($$select pg_temp.declare_fee('b', 0, 30)$$, '42501', null, 'so is a payment for somebody else');
select is(public.member_fee('10000000-0000-0000-0000-00000000000b'), null, 'a member does not learn the fee of others');
select lives_ok($$select pg_temp.declare_fee('a', 0, 30)$$, 'the fee of this year is accepted');
select lives_ok($$select pg_temp.declare_fee('a', -1, 30)$$, 'and the late one of last year');
select pg_temp.act_as('b');
select throws_ok($$select pg_temp.declare_fee('b', 0, 30)$$, '42501', null, 'an excluded member declares nothing');
select pg_temp.act_as('c');
select throws_ok($$select pg_temp.declare_fee('c', 0, 30)$$, '42501', null, 'nor does an applicant');
select pg_temp.act_as('d');
select throws_ok($$select pg_temp.declare_fee('d', 0, 30)$$, '42501', null, 'nor an honorary member');

-- The deadline of the board has passed: Anna has two unpaid years.
reset role;
update public.settings set value = to_jsonb(public.current_fiscal_year() || '-10-01') where key = 'fee.due_date';
select is((select status from public.member_status where member_id = '10000000-0000-0000-0000-00000000000a'),
  case when public.last_counted_fiscal_year() = public.current_fiscal_year() then 'excluded' else 'dormant' end,
  'the register excludes after the deadline');
update public.settings set value = 'null' where key = 'fee.due_date';
select is((select status from public.member_status where member_id = '10000000-0000-0000-0000-00000000000a'), 'dormant',
  'and not before');

select * from finish();
rollback;
