-- Card #132: what the public donation page may show.
-- Run with: npm run db:test. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(7);

update public.settings set value = '"https://paypal.me/kgktest"' where key = 'payment.paypal_me_url';
update public.settings set value = '{"holder": "KGK e.V.", "bank": "Testbank", "iban": "DE89370400440532013000", "bic": null}'
where key = 'payment.bank';
update public.settings set value = '{"paypal": false, "bank": false}' where key = 'payment.donations';

-- Tina: treasurer. Ben: member.
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-00000000000' || n)::uuid, n || '@test.local', 'authenticated', 'authenticated'
from unnest(array['b', 'd']) as n;
insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, ('00000000-0000-0000-0000-00000000000' || v.n)::uuid,
  v.name, 'Test', lower(v.name) || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'worker'), 2025,
  (select id from public.admission_statuses where code = 'admitted'), now()
from (values ('b', 'Ben'), ('d', 'Tina')) as v(n, name);
insert into public.board_roles (member_id, role_id, starts_on) values
  ('10000000-0000-0000-0000-00000000000d', (select id from public.board_role_types where code = 'treasurer'), '2026-01-01');

create function pg_temp.act_as(n text, aal text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000000' || n, 'aal', aal)::text, true);
end $$;

-- Visitors: nothing while the switch is off, and never the settings rows.
set local role anon;
select is(public.donation_details(), '{"paypalMeUrl": null, "bank": null}'::jsonb, 'switched off: the page shows no details');
select is((select count(*) from public.settings where key in ('payment.paypal_me_url', 'payment.bank')), 0::bigint,
  'visitors never read the payment settings themselves');
reset role;

-- A member cannot switch it on.
set local role authenticated;
select pg_temp.act_as('b', 'aal1');
select throws_ok($$ select public.save_settings('{"payment.donations": {"paypal": true, "bank": true}}') $$,
  '42501', null, 'member: cannot change the donation page');

-- The treasurer can, with the second factor.
select pg_temp.act_as('d', 'aal2');
select lives_ok($$ select public.save_settings('{"payment.donations": {"paypal": true, "bank": false}}') $$,
  'treasurer: switches the PayPal address on');
reset role;

set local role anon;
select is(public.donation_details() ->> 'paypalMeUrl', 'https://paypal.me/kgktest', 'PayPal shown once switched on');
select is(public.donation_details() -> 'bank', 'null'::jsonb, 'the bank details stay hidden');
reset role;

update public.settings set value = '""' where key = 'payment.paypal_me_url';
set local role anon;
select is(public.donation_details() ->> 'paypalMeUrl', null, 'no PayPal address set: nothing shown, even switched on');
reset role;

select * from finish();
rollback;
