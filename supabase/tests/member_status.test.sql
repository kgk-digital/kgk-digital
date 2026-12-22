-- Card #65: the SQL rules give the same results as domain/rules on the same
-- test cases (domain/rules/fiscalYear.test.ts, memberStatus.test.ts,
-- canVote.test.ts). Run with: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(35);

-- fiscal_year_of = fiscalYearOf()
select is(public.fiscal_year_of('2026-11-15', 10), 2026, 'November belongs to the fiscal year that started in October');
select is(public.fiscal_year_of('2026-09-30', 10), 2025, 'September belongs to the previous fiscal year');
select is(public.fiscal_year_of('2026-10-01', 10), 2026, 'the fiscal year starts on October 1');
select is(public.fiscal_year_of('2026-01-01', 1), 2026, 'with a start in January the fiscal year is the calendar year');

-- compute_member_status = memberStatus(), member admitted in 2022, 2 years to exclusion
select is(public.compute_member_status('admitted', false, 2022, '{}', 2021, 2), null::text,'null before the member joined');
select is(public.compute_member_status('pending', false, 2022, '{2022}', 2022, 2), 'pending', 'a pending application stays pending, even if paid');
select is(public.compute_member_status('rejected', false, 2022, '{2022}', 2022, 2), 'rejected', 'a rejected application stays rejected, even if paid');
select is(public.compute_member_status('admitted', true, 2022, '{}', 2025, 2), 'honorary', 'an honorary member stays honorary without any fee');
select is(public.compute_member_status('admitted', false, 2022, '{2022}', 2022, 2), 'active', 'active when the fee of the fiscal year is paid');
select is(public.compute_member_status('admitted', false, 2022, '{2022}', 2023, 2), 'dormant', 'dormant after the first unpaid fiscal year');
select is(public.compute_member_status('admitted', false, 2022, '{2022}', 2024, 2), 'excluded', 'excluded on the second unpaid fiscal year in a row');
select is(public.compute_member_status('admitted', false, 2022, '{2022,2025}', 2025, 2), 'excluded', 'stays excluded after paying again');
select is(public.compute_member_status('admitted', false, 2022, '{2022,2024}', 2025, 2), 'dormant', 'not excluded when the unpaid years are not consecutive');
select is(public.compute_member_status('admitted', false, 2022, '{2022}', 2024, 3), 'dormant', 'uses the number of years given, not a constant');
select is(public.compute_member_status('admitted', false, 2022, null, 2022, 2), 'dormant', 'no payment at all counts as unpaid');

-- Years that are not over yet (last_counted_year)
select is(public.compute_member_status('admitted', false, 2022, '{2022}', 2024, 2, 2023), 'dormant', 'the second unpaid year does not exclude before it counts');
select is(public.compute_member_status('admitted', false, 2022, '{2022}', 2025, 2, 2024), 'excluded', 'two counted unpaid years exclude');

-- last_counted_fiscal_year() = lastCountedFiscalYear(): the deadline of the board
update public.settings set value = 'null' where key = 'fee.due_date';
select is(public.last_counted_fiscal_year(), public.current_fiscal_year() - 1, 'without a deadline the running year does not count');
update public.settings set value = to_jsonb(((now() at time zone 'Europe/Berlin')::date)::text) where key = 'fee.due_date';
select is(public.last_counted_fiscal_year(), public.current_fiscal_year() - 1, 'on the day of the deadline neither');
update public.settings set value = to_jsonb(((now() at time zone 'Europe/Berlin')::date - 366)::text) where key = 'fee.due_date';
select is(public.last_counted_fiscal_year(), public.current_fiscal_year() - 1, 'a deadline of an earlier fiscal year does not count');
update public.settings set value = '"soon"' where key = 'fee.due_date';
select is(public.last_counted_fiscal_year(), public.current_fiscal_year() - 1, 'a value that is no date is ignored');
-- The first day of the fiscal year has passed on every day but itself.
update public.settings set value = to_jsonb(public.current_fiscal_year() || '-10-01') where key = 'fee.due_date';
select is(public.last_counted_fiscal_year(), public.current_fiscal_year()
  - case when to_char(now() at time zone 'Europe/Berlin', 'MM-DD') = '10-01' then 1 else 0 end, 'after the deadline the running year counts');

-- compute_voting_right = canVote(), rule 1/2
select is(public.compute_voting_right('active', 2, 1, 1, 2), 'allowed', 'active member who attended exactly half of the assemblies');
select is(public.compute_voting_right('active', 3, 1, 1, 2), 'low_attendance', 'active member below the required attendance');
select is(public.compute_voting_right('active', 0, 0, 1, 2), 'allowed', 'attendance not checked when no assembly was held yet');
select is(public.compute_voting_right('dormant', 2, 2, 1, 2), 'not_active', 'a dormant member cannot vote, even with full attendance');
select is(public.compute_voting_right('honorary', 2, 2, 1, 2), 'honorary', 'an honorary member cannot vote, with its own reason');
select is(public.compute_voting_right(null, 0, 0, 1, 2), 'not_active', 'a person who is not a member yet cannot vote');
select is(public.compute_voting_right('active', 3, 2, 2, 3), 'allowed', 'fractions are compared exactly: 2 of 3 meets 2/3');

-- member_statuses() and the member_status view read the tables
insert into public.members (id, first_name, last_name, email, birth_date, address, fee_category_id,
                            joined_fiscal_year, admission_status_id, is_honorary, consent_at)
select v.id::uuid, 'Test', v.name, v.name || '@example.de', '1990-01-01', 'Kaiserslautern',
       (select id from public.fee_categories where code = 'worker'),
       2022, (select id from public.admission_statuses where code = v.admission), v.honorary, now()
from (values
  ('00000000-0000-0000-0000-0000000000a1', 'paid', 'admitted', false),
  ('00000000-0000-0000-0000-0000000000a2', 'unpaid', 'admitted', false),
  ('00000000-0000-0000-0000-0000000000a3', 'honorary', 'admitted', true),
  ('00000000-0000-0000-0000-0000000000a4', 'applicant', 'pending', false)
) as v (id, name, admission, honorary);

insert into public.memberships (member_id, fiscal_year, amount_due, paid, paid_at) values
  ('00000000-0000-0000-0000-0000000000a1', 2022, 30, true, now()),
  ('00000000-0000-0000-0000-0000000000a1', 2023, 30, true, now()),
  ('00000000-0000-0000-0000-0000000000a2', 2022, 30, true, now()),
  ('00000000-0000-0000-0000-0000000000a2', 2023, 30, false, null);

select is((select status from public.member_statuses(2023) where member_id = '00000000-0000-0000-0000-0000000000a1'),
          'active', 'member_statuses: fee of 2023 paid → active');
select is((select status from public.member_statuses(2023) where member_id = '00000000-0000-0000-0000-0000000000a2'),
          'dormant', 'member_statuses: a membership row that is not paid does not count');
select is((select status from public.member_statuses(2024) where member_id = '00000000-0000-0000-0000-0000000000a2'),
          'excluded', 'member_statuses: 2 unpaid years in a row → excluded');
select is((select status from public.member_statuses(2023) where member_id = '00000000-0000-0000-0000-0000000000a3'),
          'honorary', 'member_statuses: honorary member');
select is((select status from public.member_statuses(2023) where member_id = '00000000-0000-0000-0000-0000000000a4'),
          'pending', 'member_statuses: application not decided yet');
select is((select count(*)::integer from public.member_status where fiscal_year = public.current_fiscal_year()
           and member_id::text like '00000000-0000-0000-0000-0000000000a%'),
          4, 'the view gives one row per member for the current fiscal year');

select * from finish();
rollback;
