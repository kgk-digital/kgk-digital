-- Card #83: members sign up for events and sign off again. Only through these
-- functions: the table has no insert or update policy, so the number of places
-- cannot be bypassed.

-- Answers: registered, not_member, not_found, closed (draft, cancelled, over or
-- already started) or full.
create or replace function public.register_for_event(p_event_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid := (select public.current_member_id());
  v_event record;
  v_confirmed uuid := (select id from public.registration_statuses where code = 'confirmed');
  v_taken integer;
begin
  if v_member is null or not public.is_admitted_member() then
    return 'not_member';
  end if;

  -- The lock makes two people wait for each other: the last place is given once.
  select e.capacity, e.starts_at, s.code as status into v_event
  from public.events e
  join public.event_statuses s on s.id = e.status_id
  where e.id = p_event_id
  for update of e;

  if not found or v_event.status = 'draft' then
    return 'not_found';
  end if;
  if v_event.status <> 'published' or v_event.starts_at <= now() then
    return 'closed';
  end if;

  if exists (
    select 1 from public.registrations
    where event_id = p_event_id and member_id = v_member and status_id = v_confirmed
  ) then
    return 'registered';
  end if;

  select count(*) into v_taken
  from public.registrations r
  join public.registration_statuses s on s.id = r.status_id
  where r.event_id = p_event_id
    and s.code in ('pending', 'confirmed')
    and r.member_id is distinct from v_member;
  if v_event.capacity is not null and v_taken >= v_event.capacity then
    return 'full';
  end if;

  -- Someone who had signed off gets their line back, at the end of the list.
  insert into public.registrations (event_id, member_id, status_id, consent_at, created_by)
  values (p_event_id, v_member, v_confirmed, now(), (select auth.uid()))
  on conflict (event_id, member_id) where member_id is not null
  do update set status_id = excluded.status_id, consent_at = excluded.consent_at, created_at = now();
  return 'registered';
end;
$$;

-- False when there is nothing to cancel, or the event has already started.
create or replace function public.cancel_event_registration(p_event_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.registrations r
  set status_id = (select id from public.registration_statuses where code = 'cancelled')
  from public.events e
  where e.id = r.event_id
    and r.event_id = p_event_id
    and r.member_id = (select public.current_member_id())
    and e.starts_at > now()
    and r.status_id <> (select id from public.registration_statuses where code = 'cancelled');
  return found;
end;
$$;

revoke execute on function public.register_for_event(uuid) from public, anon;
revoke execute on function public.cancel_event_registration(uuid) from public, anon;
grant execute on function public.register_for_event(uuid) to authenticated;
grant execute on function public.cancel_event_registration(uuid) to authenticated;
