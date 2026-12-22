-- Cards #65 and #90: a member represented by proxy attended the assembly (§ 9)
-- and counts for its quorum (§ 6.1 g). Answer of the client, 20.12.2026.
-- record_attendance() only accepts a proxy whose holder is in the room.
--
-- Same function as before, only "attended" changes. Held = closed by the board.
-- Runs with the rights of the caller (Row Level Security).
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
          and (s.code = 'present' or att.proxy_member_id is not null)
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
