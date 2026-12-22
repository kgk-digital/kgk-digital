-- Card #96: import of the register.
-- Run with `npm run db:test`. Everything is rolled back at the end.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(10);

-- One member of the file, as scripts/import-members.mts sends it.
create function pg_temp.member(p_email text, p_changes jsonb default '{}')
returns jsonb language sql as $$
  select jsonb_build_object(
    'firstName', 'Lea', 'lastName', 'Import', 'email', p_email, 'phone', '',
    'birthDate', '1999-02-01', 'address', 'Kaiserslautern', 'feeCategory', 'student',
    'joinedFiscalYear', public.current_fiscal_year() - 2, 'isHonorary', false,
    'newsletterOptIn', true, 'consentOn', '2024-10-05',
    'paidFiscalYears', jsonb_build_array(public.current_fiscal_year() - 2, public.current_fiscal_year() - 1, public.current_fiscal_year())
  ) || p_changes;
$$;

set local role service_role;
select is(
  public.import_members(jsonb_build_array(
    pg_temp.member('Paid@Import.test'),
    pg_temp.member('unpaid@import.test', '{"paidFiscalYears": []}'),
    pg_temp.member('honorary@import.test', '{"paidFiscalYears": [], "isHonorary": true}')
  )),
  3,
  'the number of saved members is returned'
);
reset role;

select ok(
  (select s.code = 'admitted' and m.phone is null and m.newsletter_opt_in
     and (m.consent_at at time zone 'Europe/Berlin')::date = '2024-10-05'
   from public.members m join public.admission_statuses s on s.id = m.admission_status_id
   where m.email = 'paid@import.test'),
  'admitted, e-mail in lower case, empty phone as null, day of the consent kept'
);

select is(
  (select count(*)::integer from public.memberships ms join public.members m on m.id = ms.member_id
   where m.email = 'paid@import.test' and ms.paid and ms.amount_due = public.member_fee(m.id)),
  3,
  'one paid membership per fiscal year, with the fee of the category'
);

select is(
  (select count(*)::integer from public.payments p join public.members m on m.id = p.member_id
   where m.email like '%@import.test'),
  0,
  'no payment is made up'
);

select results_eq(
  $$ select m.email, st.status from public.members m
     join public.member_statuses(public.current_fiscal_year()) st on st.member_id = m.id
     where m.email like '%@import.test' order by m.email $$,
  $$ values ('honorary@import.test', 'honorary'), ('paid@import.test', 'active'), ('unpaid@import.test', 'excluded') $$,
  'the status follows from the paid years'
);

-- All or nothing.
select throws_ok(
  $$ select public.import_members(jsonb_build_array(
    pg_temp.member('new@import.test'), pg_temp.member('PAID@import.test'))) $$,
  '23505', null,
  'an e-mail that is already registered stops the import'
);
select is_empty(
  $$ select 1 from public.members where email = 'new@import.test' $$,
  'and the members before it are not saved either'
);
select throws_ok(
  $$ select public.import_members(jsonb_build_array(pg_temp.member('cat@import.test', '{"feeCategory": "retired"}'))) $$,
  '22023', null,
  'an unknown fee category is an error'
);

-- Nobody can call it from the browser.
select ok(
  not has_function_privilege('anon', 'public.import_members(jsonb)', 'execute'),
  'visitors may not import'
);
select ok(
  not has_function_privilege('authenticated', 'public.import_members(jsonb)', 'execute'),
  'signed-in users may not import'
);

select * from finish();
rollback;
