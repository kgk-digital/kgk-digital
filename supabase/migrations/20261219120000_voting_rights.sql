-- Card #65, part 2: the statute rules come from the table rules (card #61),
-- and the voting right of every member is computed from the assemblies and the
-- attendance (card #60).

-- The statutes are public (page /satzung), so the rules are too. Changed by
-- migrations only.
create policy rules_select on public.rules
  for select to anon, authenticated using (true);

-- Same columns as in part 1, now with the values in force today.
create or replace function public.statute_rules()
returns table (
  fiscal_year_start_month integer,
  dormant_years_to_exclusion integer,
  min_attendance_numerator integer,
  min_attendance_denominator integer
)
language sql
stable
set search_path = ''
as $$
  with current_rules as (
    select distinct on (r.key) r.key, r.value, r.numerator, r.denominator
    from public.rules r
    where r.effective_from <= current_date
    order by r.key, r.effective_from desc
  )
  select
    (select value::integer from current_rules where key = 'fiscal_year_start_month'),
    (select value::integer from current_rules where key = 'membership.dormant_years_to_exclusion'),
    (select numerator from current_rules where key = 'vote.min_attendance_ratio'),
    (select denominator from current_rules where key = 'vote.min_attendance_ratio');
$$;

-- Voting right of every member at a point in time (statute § 9). For an
-- assembly: its fiscal year and its date, so that only earlier assemblies count.
--
-- Held = closed by the board: an assembly whose attendance was not recorded
-- must not take the vote away from everyone. Attended = present in person: a
-- member represented by proxy did not attend.
--
-- Runs with the rights of the caller: the board sees everyone, a member only
-- themselves (Row Level Security).
create or replace function public.voting_rights(for_fiscal_year integer, before_time timestamptz default now())
returns table (
  member_id uuid,
  status text,
  assemblies_held integer,
  assemblies_attended integer,
  voting_right text  -- allowed, not_active, honorary or low_attendance
)
language sql
stable
set search_path = ''
as $$
  with held as (
    select a.id
    from public.assemblies a
    join public.assembly_statuses s on s.id = a.status_id
    where a.fiscal_year = for_fiscal_year and a.held_at < before_time and s.code = 'closed'
  ),
  counted as (
    select
      ms.member_id,
      ms.status,
      (select count(*)::integer from held) as assemblies_held,
      (
        select count(*)::integer
        from public.attendance att
        join public.attendance_statuses s on s.id = att.status_id
        where att.member_id = ms.member_id
          and att.assembly_id in (select id from held)
          and s.code = 'present'
      ) as assemblies_attended
    from public.member_statuses(for_fiscal_year) ms
  )
  select
    c.member_id, c.status, c.assemblies_held, c.assemblies_attended,
    public.compute_voting_right(
      c.status, c.assemblies_held, c.assemblies_attended,
      r.min_attendance_numerator, r.min_attendance_denominator
    )
  from counted c cross join public.statute_rules() r;
$$;

revoke execute on function public.voting_rights(integer, timestamptz) from public, anon;
grant execute on function public.voting_rights(integer, timestamptz) to authenticated;
