-- Card #47: reminder of the fee before the due date.
-- Run with: npm run db:test. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(12);

-- Due in 10 days (Kaiserslautern), reminders 14 days before: today is in the period.
update public.settings set value = to_jsonb(((now() at time zone 'Europe/Berlin')::date + 10)::text)
where key = 'fee.due_date';
update public.settings set value = '14' where key = 'fee.reminder_days_before';

-- All joined this fiscal year. Dora has not paid, Paul has paid, Dina has
-- reported a payment, Hugo is an honorary member,
-- Pia is still an applicant.
insert into public.members (id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, is_honorary, consent_at)
select v.id::uuid, v.name, 'Test', v.email, '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'student'), public.current_fiscal_year(),
  (select id from public.admission_statuses where code = v.admission), v.honorary, now()
from (values
  ('30000000-0000-0000-0000-000000000001', 'Dora', 'dora@test.local', 'admitted', false),
  ('30000000-0000-0000-0000-000000000002', 'Paul', 'paul@test.local', 'admitted', false),
  ('30000000-0000-0000-0000-000000000003', 'Dina', 'dina@test.local', 'admitted', false),
  ('30000000-0000-0000-0000-000000000005', 'Hugo', 'hugo@test.local', 'admitted', true),
  ('30000000-0000-0000-0000-000000000006', 'Pia', 'pia@test.local', 'pending', false)
) as v(id, name, email, admission, honorary);

insert into public.memberships (member_id, fiscal_year, amount_due, paid, paid_at) values
  ('30000000-0000-0000-0000-000000000002', public.current_fiscal_year(), 25, true, now());

insert into public.payments (member_id, fiscal_year, method_id, amount, paid_on, state_id) values
  ('30000000-0000-0000-0000-000000000003', public.current_fiscal_year(),
   (select id from public.payment_methods where code = 'paypal'), 25, current_date,
   (select id from public.payment_states where code = 'declared'));

-- Only the server (secret key) runs the job.
set local role authenticated;
select throws_ok($$select public.queue_fee_reminders()$$, '42501', null, 'member: cannot queue reminders');
reset role;

-- Other members of the local database (seed) may get one too: count ours.
select public.queue_fee_reminders();

select is((select count(*)::integer from public.email_queue where template = 'fee-reminder'
  and recipient_email = 'dora@test.local'), 1, 'unpaid member: one reminder');
select is((select count(*)::integer from public.email_queue where template = 'fee-reminder'
  and recipient_email in ('paul@test.local', 'dina@test.local', 'hugo@test.local', 'pia@test.local')), 0,
  'paid, reported, honorary, applicant: no reminder');

select is((select payload ->> 'amount' from public.email_queue where recipient_email = 'dora@test.local'), '25',
  'the reminder carries the fee of the member');
select is((select (payload ->> 'fiscalYear')::integer from public.email_queue where recipient_email = 'dora@test.local'),
  public.current_fiscal_year(), 'the reminder carries the fiscal year');
select is((select payload ->> 'dueDate' from public.email_queue where recipient_email = 'dora@test.local'),
  ((now() at time zone 'Europe/Berlin')::date + 10)::text, 'the reminder carries the due date');
select is((select assembly_id from public.email_queue where recipient_email = 'dora@test.local'), null,
  'a reminder belongs to no assembly');

-- The job runs every night of the period: still one reminder, also once sent.
select is(public.queue_fee_reminders(), 0, 'second run: nothing new');
delete from public.email_queue where recipient_email = 'dora@test.local';
select is(public.queue_fee_reminders(), 0, 'sent already: no second reminder');
select is((select count(*)::integer from public.email_queue where recipient_email = 'dora@test.local'), 0,
  'Dora is not reminded twice');

-- Outside the period nothing is queued.
delete from public.fee_reminders;
update public.settings set value = to_jsonb(((now() at time zone 'Europe/Berlin')::date + 30)::text)
where key = 'fee.due_date';
select is(public.queue_fee_reminders(), 0, 'more than 14 days before: no reminder');
update public.settings set value = to_jsonb(((now() at time zone 'Europe/Berlin')::date - 1)::text)
where key = 'fee.due_date';
select is(public.queue_fee_reminders(), 0, 'after the due date: no reminder');

select * from finish();
rollback;
