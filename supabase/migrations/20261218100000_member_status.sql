-- Card #65, part 1: member status and voting right, computed and never stored
-- (specs § 5). Same rules and same test cases as domain/rules (memberStatus,
-- canVote, fiscalYearOf): see supabase/tests/member_status.test.sql.
--
-- The voting_rights view (one row per assembly and member) needs the tables
-- assemblies and attendance of card #60: it comes in part 2, once #60 is merged.

-- Statute rules used below. TODO(#61): read them from the rules table once it
-- exists. Until then the values of the statutes, in this one place.
create or replace function public.statute_rules()
returns table (
  fiscal_year_start_month integer,     -- § 1.4: October
  dormant_years_to_exclusion integer,  -- § 4 (1): 2 unpaid fiscal years in a row
  min_attendance_numerator integer,    -- § 9: half of the assemblies of the fiscal year
  min_attendance_denominator integer
)
language sql
stable
set search_path = ''
as $$
  select 10, 2, 1, 2;
$$;

-- Fiscal year of a date, named after the calendar year in which it starts,
-- like fiscalYearOf() in domain/rules: with October, 2026-11-15 → 2026 and
-- 2026-09-30 → 2025.
create or replace function public.fiscal_year_of(day date, start_month integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case
    when extract(month from day)::integer >= start_month then extract(year from day)::integer
    else extract(year from day)::integer - 1
  end;
$$;

-- Fiscal year today, in the association's time zone.
create or replace function public.current_fiscal_year()
returns integer
language sql
stable
set search_path = ''
as $$
  select public.fiscal_year_of(
    (now() at time zone 'Europe/Berlin')::date,
    (select fiscal_year_start_month from public.statute_rules())
  );
$$;

-- Status of a member for a fiscal year, like memberStatus() in domain/rules.
-- Returns null when the person was not a member yet in that fiscal year.
create or replace function public.compute_member_status(
  admission text,               -- admission_statuses.code
  is_honorary boolean,
  joined_fiscal_year integer,
  paid_fiscal_years integer[],  -- fiscal years whose fee is confirmed
  fiscal_year integer,
  dormant_years_to_exclusion integer
)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  unpaid_in_a_row integer := 0;
  y integer;
begin
  if fiscal_year < joined_fiscal_year then return null; end if;
  if admission = 'pending' then return 'pending'; end if;
  if admission = 'rejected' then return 'rejected'; end if;
  if is_honorary then return 'honorary'; end if;

  -- Exclusion is final: a later payment does not bring the member back, a new
  -- written application is required (same as domain/rules).
  for y in joined_fiscal_year .. fiscal_year loop
    if y = any (coalesce(paid_fiscal_years, '{}')) then
      unpaid_in_a_row := 0;
    else
      unpaid_in_a_row := unpaid_in_a_row + 1;
      if unpaid_in_a_row >= dormant_years_to_exclusion then return 'excluded'; end if;
    end if;
  end loop;

  if fiscal_year = any (coalesce(paid_fiscal_years, '{}')) then return 'active'; end if;
  return 'dormant';
end;
$$;

-- Voting right, like canVote() in domain/rules (statute § 9 and § 6.1 f).
-- Returns 'allowed', or the reason as a code the page translates:
-- 'not_active', 'honorary' or 'low_attendance'.
create or replace function public.compute_voting_right(
  status text,
  assemblies_held integer,      -- assemblies of the fiscal year already held
  assemblies_attended integer,
  min_attendance_numerator integer,
  min_attendance_denominator integer
)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when status = 'honorary' then 'honorary'
    when status is distinct from 'active' then 'not_active'
    -- attended / held >= numerator / denominator, with integers only.
    when assemblies_held > 0
      and assemblies_attended * min_attendance_denominator < assemblies_held * min_attendance_numerator
      then 'low_attendance'
    else 'allowed'
  end;
$$;

-- Status of every member for one fiscal year (registers, quorum, past years).
-- Runs with the rights of the caller, so the RLS of members and memberships applies.
create or replace function public.member_statuses(for_fiscal_year integer)
returns table (member_id uuid, fiscal_year integer, status text)
language sql
stable
set search_path = ''
as $$
  select
    m.id,
    for_fiscal_year,
    public.compute_member_status(
      s.code,
      m.is_honorary,
      m.joined_fiscal_year,
      array(
        select ms.fiscal_year from public.memberships ms
        where ms.member_id = m.id and ms.paid
      ),
      for_fiscal_year,
      (select dormant_years_to_exclusion from public.statute_rules())
    )
  from public.members m
  join public.admission_statuses s on s.id = m.admission_status_id;
$$;

-- Status of every member for the current fiscal year. security_invoker: the
-- view does not bypass the RLS of members and memberships (card #62).
create view public.member_status
with (security_invoker = true)
as
  select member_id, fiscal_year, status
  from public.member_statuses(public.current_fiscal_year());

comment on view public.member_status is
  'Status of each member for the current fiscal year (card #65). Computed, never stored.';
