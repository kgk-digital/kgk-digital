-- Card #127: member card with QR code.
-- Run with: npm run db:test. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(14);

-- Lea: active (paid). Paul: dormant (not paid). Marie: honorary.
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-00000000000' || v.n)::uuid, v.n || '@test.local', 'authenticated', 'authenticated'
from (values ('a'), ('b'), ('c')) as v(n);
insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, is_honorary, consent_at)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, ('00000000-0000-0000-0000-00000000000' || v.n)::uuid,
  v.name, 'Test', lower(v.name) || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'student'), public.current_fiscal_year(),
  (select id from public.admission_statuses where code = 'admitted'), v.honorary, now()
from (values ('a', 'Lea', false), ('b', 'Paul', false), ('c', 'Marie', true)) as v(n, name, honorary);
insert into public.memberships (member_id, fiscal_year, amount_due, paid, paid_at)
values ('10000000-0000-0000-0000-00000000000a', public.current_fiscal_year(), 25, true, now());

create function pg_temp.act_as(n text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000000' || n, 'aal', 'aal1')::text, true);
end $$;

set local role authenticated;

-- The table stays closed.
select pg_temp.act_as('a');
select throws_ok('select * from public.member_cards', '42501', null, 'member: cannot read the tokens');

-- Lea gets a card, the same one each time.
select is(public.my_member_card() ->> 'status', 'active', 'active member: card');
select ok((public.my_member_card() ->> 'token') ~ '^[0-9a-f]{64}$', 'random token of 64 hex characters');
create temp table first_token on commit drop as select public.my_member_card() ->> 'token' as token;
select is(public.my_member_card() ->> 'token', (select token from first_token), 'same card on the next visit');
select is(public.my_member_card() ->> 'firstName', 'Lea', 'with the name');
select is(public.my_member_card() ->> 'memberNumber', '10000000', 'short member number');

-- Checking: valid, with the first name only.
select is(public.check_member_card((select token from first_token)),
  jsonb_build_object('valid', true, 'firstName', 'Lea', 'fiscalYear', public.current_fiscal_year()),
  'scan: valid, first name and fiscal year only');

-- Renewed: the old card is invalid.
select isnt(public.my_member_card(true) ->> 'token', (select token from first_token), 'renewed: new token');
select is(public.check_member_card((select token from first_token)) ->> 'valid', 'false', 'old card invalid');

-- No card for a dormant member; a card for the honorary member.
select pg_temp.act_as('b');
select is(public.my_member_card(), jsonb_build_object('status', 'dormant'), 'dormant member: no card');
select pg_temp.act_as('c');
select is(public.my_member_card() ->> 'status', 'honorary', 'honorary member: card');

-- Visitors check too; nonsense is simply invalid.
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select is(public.check_member_card('not-a-token') ->> 'valid', 'false', 'visitor: bad token is invalid');
select is(public.check_member_card(repeat('a', 64)) ->> 'valid', 'false', 'visitor: unknown token is invalid');
select throws_ok($$ select public.my_member_card() $$, '42501', null, 'visitor: has no card');

select * from finish();
rollback;
