-- Card #130: expense claims, decision and receipts.
-- Run with: npm run db:test. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(20);

-- Anna and Ben: members. Nora: application pending. Tina: treasurer.
-- Pia: auditor (Kassenprüfer).
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-00000000000' || n)::uuid, n || '@test.local', 'authenticated', 'authenticated'
from unnest(array['a', 'b', 'c', 'd', 'e']) as n;

insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, ('00000000-0000-0000-0000-00000000000' || v.n)::uuid,
  v.name, 'Test', lower(v.name) || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'worker'), 2025,
  (select id from public.admission_statuses where code = v.admission), now()
from (values ('a', 'Anna', 'admitted'), ('b', 'Ben', 'admitted'), ('c', 'Nora', 'pending'),
  ('d', 'Tina', 'admitted'), ('e', 'Pia', 'admitted')) as v(n, name, admission);

insert into public.board_roles (member_id, role_id, starts_on) values
  ('10000000-0000-0000-0000-00000000000d', (select id from public.board_role_types where code = 'treasurer'), '2026-01-01'),
  ('10000000-0000-0000-0000-00000000000e', (select id from public.board_role_types where code = 'auditor'), '2026-01-01');

create function pg_temp.act_as(n text, aal text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000000' || n, 'aal', aal)::text, true);
end $$;

create function pg_temp.claim_one() returns uuid language sql security definer as $$
  select id from public.reimbursements where receipt_path = '10000000-0000-0000-0000-00000000000a/one.pdf'
$$;
grant execute on function pg_temp.claim_one() to authenticated;

set local role authenticated;

-- Anna files a claim.
select pg_temp.act_as('a', 'aal1');
select lives_ok($$
  insert into storage.objects (bucket_id, name)
  values ('receipts', '10000000-0000-0000-0000-00000000000a/one.pdf')
$$, 'member: uploads a receipt into their own folder');
select throws_ok($$
  insert into storage.objects (bucket_id, name)
  values ('receipts', '10000000-0000-0000-0000-00000000000b/x.pdf')
$$, '42501', null, 'member: cannot upload into the folder of another member');
select lives_ok($$
  insert into public.reimbursements (member_id, amount, spent_on, purpose, receipt_path, receipt_name)
  values ('10000000-0000-0000-0000-00000000000a', 12.50, current_date,
    'Getränke', '10000000-0000-0000-0000-00000000000a/one.pdf', 'beleg.pdf')
$$, 'member: files a claim');
select throws_ok($$
  insert into public.reimbursements (member_id, amount, spent_on, purpose, receipt_path, receipt_name)
  values ('10000000-0000-0000-0000-00000000000b', 1, current_date, 'xyz', '10000000-0000-0000-0000-00000000000b/x.pdf', 'x')
$$, '42501', null, 'member: cannot file for somebody else');
select throws_ok($$
  insert into public.reimbursements (member_id, amount, spent_on, purpose, receipt_path, receipt_name, state)
  values ('10000000-0000-0000-0000-00000000000a', 1, current_date, 'xyz', '10000000-0000-0000-0000-00000000000a/y.pdf', 'y', 'paid')
$$, '42501', null, 'member: cannot set the state');
select throws_ok($$ update public.reimbursements set amount = 99 $$, '42501', null, 'member: cannot change a claim');
select is(public.decide_reimbursement(pg_temp.claim_one(), 'approved'), 'forbidden',
  'member: cannot decide');
-- Deleting a receipt goes through the Storage API only (Supabase refuses
-- direct deletes in SQL); the policy receipts_delete is checked there.

-- Ben sees neither the claim nor the receipt.
select pg_temp.act_as('b', 'aal1');
select is((select count(*) from public.reimbursements), 0::bigint, 'other member: sees no claim');
select is((select count(*) from storage.objects where bucket_id = 'receipts'), 0::bigint, 'other member: sees no receipt');

-- Nora has applied only.
select pg_temp.act_as('c', 'aal1');
select throws_ok($$
  insert into storage.objects (bucket_id, name) values ('receipts', '10000000-0000-0000-0000-00000000000c/x.pdf')
$$, '42501', null, 'applicant: cannot upload');

-- Treasurer: only with the second factor, and in the right order.
select pg_temp.act_as('d', 'aal1');
select is(public.decide_reimbursement(pg_temp.claim_one(), 'approved'), 'forbidden',
  'treasurer without second factor: cannot decide');
select pg_temp.act_as('d', 'aal2');
select is(public.decide_reimbursement(pg_temp.claim_one(), 'paid'), 'wrong_state',
  'treasurer: cannot pay before approving');
select is(public.decide_reimbursement(pg_temp.claim_one(), 'approved'), 'done', 'treasurer: approves');
select is((select count(*) from storage.objects where name = '10000000-0000-0000-0000-00000000000a/one.pdf'), 1::bigint,
  'treasurer: sees the receipt');

select pg_temp.act_as('a', 'aal1');
select is_empty($$ delete from public.reimbursements returning id $$, 'member: cannot withdraw an approved claim');

select pg_temp.act_as('d', 'aal2');
select is(public.decide_reimbursement(pg_temp.claim_one(), 'paid'), 'done', 'treasurer: marks as paid');
select is((select state from public.reimbursements where id = pg_temp.claim_one()), 'paid',
  'the claim is paid');

-- Four eyes: the treasurer does not decide on her own claim.
reset role;
insert into public.reimbursements (id, member_id, amount, spent_on, purpose, receipt_path, receipt_name)
values ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-00000000000d', 30, current_date,
  'Porto', '10000000-0000-0000-0000-00000000000d/two.pdf', 'porto.pdf');
set local role authenticated;
select is(public.decide_reimbursement('20000000-0000-0000-0000-000000000002', 'approved'), 'own_claim',
  'treasurer: cannot decide on her own claim');

-- Auditor reads, does not decide.
select pg_temp.act_as('e', 'aal2');
select is((select count(*) from public.reimbursements where id = pg_temp.claim_one()), 1::bigint,
  'auditor: sees the claim');
select is(public.decide_reimbursement(pg_temp.claim_one(), 'rejected', 'x'), 'forbidden',
  'auditor: cannot decide');

select * from finish();
rollback;
