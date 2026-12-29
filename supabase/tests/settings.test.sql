-- Card #92: who reads and changes the settings. Rolled back at the end.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(25);

-- Anna: member. Tina: treasurer. Pat: chair. Ivo: applicant. Eli: excluded.
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-00000000000a', 'anna@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'tina@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000c', 'pat@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000d', 'ivo@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000e', 'eli@test.local', 'authenticated', 'authenticated');

insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, ('00000000-0000-0000-0000-00000000000' || v.n)::uuid,
  v.name, 'Test', lower(v.name) || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'worker'), 2025,
  (select id from public.admission_statuses where code = 'admitted'), now()
from (values ('a', 'Anna'), ('b', 'Tina'), ('c', 'Pat')) as v(n, name);

-- Anna paid every year since she joined.
insert into public.memberships (member_id, fiscal_year, amount_due, paid, paid_at)
select '10000000-0000-0000-0000-00000000000a', y, 30, true, now()
from generate_series(2025, public.current_fiscal_year()) as y;

-- Ivo applied and can sign in; Eli joined four years ago and never paid.
insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, ('00000000-0000-0000-0000-00000000000' || v.n)::uuid,
  v.name, 'Test', lower(v.name) || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'worker'), v.joined,
  (select id from public.admission_statuses where code = v.admission), now()
from (values ('d', 'Ivo', 'pending', public.current_fiscal_year()),
  ('e', 'Eli', 'admitted', public.current_fiscal_year() - 4)) as v(n, name, admission, joined);

insert into public.board_roles (member_id, role_id, starts_on) values
  ('10000000-0000-0000-0000-00000000000b', (select id from public.board_role_types where code = 'treasurer'), '2026-01-01'),
  ('10000000-0000-0000-0000-00000000000c', (select id from public.board_role_types where code = 'president'), '2026-01-01');

create function pg_temp.act_as(n text, aal text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000000' || n, 'aal', aal)::text, true);
end $$;

select throws_ok($$update public.settings set value = '{"amount": 0}' where key = 'fee.student'$$, '23514', null, 'a fee is more than 0');
select throws_ok($$update public.settings set value = '{"amount": "30"}' where key = 'fee.student'$$, '23514', null, 'a fee is a number');

set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select is((select count(*)::int from public.settings), 3, 'visitor reads the fees and their due date only');
select is((select count(*)::int from public.settings where key in ('member.whatsapp_url', 'site.admission_email')), 0,
  'visitor reads neither the WhatsApp link nor the board mailboxes');
select throws_ok($$select public.save_settings('{"fee.worker": {"amount": 1, "currency": "EUR"}}')$$, '42501', null, 'visitor changes nothing');

set local role authenticated;
select pg_temp.act_as('a', 'aal2');
select is((select count(*)::int from public.settings where key like 'payment.%'), 4, 'member reads how to pay and the switch of the donation page');
select is((select count(*)::int from public.settings where key = 'member.whatsapp_url'), 1, 'member reads the link of the WhatsApp group (card #104)');
select pg_temp.act_as('d', 'aal1');
select is((select count(*)::int from public.settings where key = 'member.whatsapp_url'), 0, 'applicant does not read the WhatsApp link');
select pg_temp.act_as('e', 'aal1');
select is((select count(*)::int from public.settings where key = 'member.whatsapp_url'), 0, 'excluded member does not read the WhatsApp link');
select pg_temp.act_as('a', 'aal2');
select is((select count(*)::int from public.settings
  where key not like 'payment.%' and key not like 'fee.%' and key <> 'member.whatsapp_url'), 0, 'member reads no other setting');
select throws_ok($$select public.save_settings('{"fee.worker": {"amount": 1, "currency": "EUR"}}')$$, '42501', null, 'member changes nothing');

select pg_temp.act_as('b', 'aal1');
select throws_ok($$select public.save_settings('{"fee.worker": {"amount": 35, "currency": "EUR"}}')$$, '42501', null, 'treasurer needs the second factor');
select pg_temp.act_as('b', 'aal2');
select lives_ok($$select public.save_settings('{"fee.worker": {"amount": 35, "currency": "EUR"}, "fee.due_date": "2027-03-31"}')$$, 'treasurer changes the fees');
select is((select value ->> 'amount' from public.settings where key = 'fee.worker'), '35', 'the new fee is saved');
select is((select updated_by from public.settings where key = 'fee.worker'),
  '00000000-0000-0000-0000-00000000000b'::uuid, 'who changed it is recorded');
select lives_ok($$select public.save_settings('{"payment.paypal_me_url": "https://paypal.me/kgk"}')$$, 'treasurer changes the PayPal address');
select is((select (h.old_value ->> 'amount') || ' ' || (h.new_value ->> 'amount') from public.settings_history h
  join public.settings s on s.id = h.setting_id where s.key = 'fee.worker' order by h.changed_at desc limit 1), '30 35', 'the history keeps both values');
select throws_ok($$insert into public.settings_history (setting_id, old_value, new_value)
  select id, '1', '2' from public.settings limit 1$$, '42501', null, 'nobody writes the history by hand');
select throws_ok($$select public.save_settings('{"association.legal": null}')$$, '42501', null, 'other settings stay closed');

select pg_temp.act_as('c', 'aal2');
select lives_ok($$select public.save_settings('{"payment.bank": {"holder": "KGK"}}')$$, 'chair changes the bank details');
select lives_ok($$select public.save_settings('{"fee.student": {"amount": 26, "currency": "EUR"}}')$$, 'chair changes the fees as backup');
select throws_ok($$select public.save_settings('{"payment.bank": {"holder": "Other"}, "association.legal": null}')$$,
  '42501', null, 'chair does not change the other settings');
select is((select value ->> 'holder' from public.settings where key = 'payment.bank'), 'KGK', 'all or nothing: the bank details stay');
select throws_ok($$select public.save_settings('{"unknown": 1}')$$, '42501', null, 'no new key');
select pg_temp.act_as('a', 'aal1');
select is((select count(*)::int from public.settings_history), 0, 'member does not read the history');

select * from finish();
rollback;
