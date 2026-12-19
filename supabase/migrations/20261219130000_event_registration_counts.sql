-- Card #89: places taken per event. The registrations themselves stay closed
-- (names and e-mails); visitors and members only get the number, and only for
-- the events they may see.
create or replace function public.event_registration_counts()
returns table (event_id uuid, taken integer)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, count(r.id)::integer
  from public.events e
  join public.event_statuses s on s.id = e.status_id
  left join public.registrations r on r.event_id = e.id
    and r.status_id in (
      select rs.id from public.registration_statuses rs where rs.code in ('pending', 'confirmed')
    )
  where (select public.has_board_access())
    or (s.code <> 'draft' and (e.is_public or (select public.is_admitted_member())))
  group by e.id;
$$;

revoke execute on function public.event_registration_counts() from public;
grant execute on function public.event_registration_counts() to anon, authenticated;
