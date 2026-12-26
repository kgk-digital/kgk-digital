-- Card #72 (PRD V3): visitors without an account sign up for a public event.
-- Same rules as register_for_event() of card #83 (published, not started,
-- places left), and only for public events. Only the server calls it, with the
-- secret key, after its own checks (Turnstile and the limit per IP, card #119).

-- Answers: registered, already (this e-mail is already signed up), not_found
-- (unknown, draft or members only), closed (cancelled, over or started) or full
-- (also for an address already on the list: see below).
create or replace function public.register_guest_for_event(p_event_id uuid, p_name text, p_email text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := trim(p_name);
  v_email text := lower(trim(p_email));
  v_event record;
  v_taken integer;
begin
  -- The server has checked the form already; this keeps rubbish out of the
  -- table if it is ever called another way.
  -- No link in the name: it goes into an e-mail to an address nobody has
  -- checked, and must not let strangers send links from our domain.
  if v_name is null or char_length(v_name) not between 1 and 120 or v_name ~* '(://|www\.)'
    or v_email is null or char_length(v_email) > 254 or v_email not like '%_@_%' then
    raise exception 'Invalid guest' using errcode = '22023'; -- invalid_parameter_value
  end if;

  -- The lock makes two visitors wait for each other: the last place is given once.
  select e.capacity, e.starts_at, e.is_public, s.code as status into v_event
  from public.events e
  join public.event_statuses s on s.id = e.status_id
  where e.id = p_event_id
  for update of e;

  if not found or v_event.status = 'draft' or not v_event.is_public then
    return 'not_found';
  end if;
  if v_event.status <> 'published' or v_event.starts_at <= now() then
    return 'closed';
  end if;

  -- "full" first: once the event is full, every address gets the same answer,
  -- so nobody can test who is on the list.
  select count(*) into v_taken
  from public.registrations r
  join public.registration_statuses s on s.id = r.status_id
  where r.event_id = p_event_id and s.code in ('pending', 'confirmed');
  if v_event.capacity is not null and v_taken >= v_event.capacity then
    return 'full';
  end if;

  if exists (
    select 1
    from public.registrations r
    join public.registration_statuses s on s.id = r.status_id
    where r.event_id = p_event_id and lower(r.guest_email) = v_email and s.code in ('pending', 'confirmed')
  ) then
    return 'already';
  end if;

  -- A guest whose registration was cancelled by the board gets a new line
  -- (same e-mail: one row per event, unique index of card #60).
  insert into public.registrations (event_id, guest_name, guest_email, status_id, consent_at)
  values (p_event_id, v_name, v_email, (select id from public.registration_statuses where code = 'confirmed'), now())
  on conflict (event_id, lower(guest_email)) where guest_email is not null
  do update set guest_name = excluded.guest_name, status_id = excluded.status_id,
    consent_at = excluded.consent_at, created_at = now();
  return 'registered';
end;
$$;

revoke execute on function public.register_guest_for_event(uuid, text, text) from public, anon, authenticated;
grant execute on function public.register_guest_for_event(uuid, text, text) to service_role;

-- The privacy notice (section 6) promises that the name and e-mail of guests
-- are deleted after the event. Every night: guests of events that started more
-- than 30 days ago (time for the board to answer questions about the event).
-- Members' registrations stay: they count for the members' history.
-- The address is also in email_log (confirmation e-mail): those lines go too.
-- After 13 months at the latest, every log line of a confirmation goes
-- (events are planned less than a year ahead).
create or replace function public.delete_past_guest_registrations()
returns void
language sql
security definer
set search_path = ''
as $$
  with past as (
    delete from public.registrations r
    using public.events e
    where e.id = r.event_id
      and r.member_id is null
      and e.starts_at < now() - interval '30 days'
    returning lower(r.guest_email) as email
  )
  delete from public.email_log l
  where l.template = 'event-registration'
    and (lower(l.recipient_email) in (select email from past) or l.created_at < now() - interval '13 months');
$$;

revoke execute on function public.delete_past_guest_registrations() from public, anon, authenticated;
grant execute on function public.delete_past_guest_registrations() to service_role;

-- pg_cron is enabled by the migration of card #119.
select cron.schedule('delete-past-guest-registrations', '23 3 * * *', 'select public.delete_past_guest_registrations()');

-- A guest withdraws (contact form, e-mail) or asks to be deleted (GDPR Art. 7
-- and 17): the board removes the registration. The row is deleted, not only
-- cancelled, so the name and the address are gone, and the place is free.
-- Same for the log line of the confirmation e-mail. Board with the second
-- factor (whole board manages events, card #89). True when a guest was removed.
create or replace function public.remove_guest_registration(p_registration_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  if not public.has_board_access() then
    raise exception 'Only the board can remove a guest' using errcode = '42501'; -- insufficient_privilege
  end if;

  -- Members sign off themselves (cancel_event_registration of card #83).
  delete from public.registrations
  where id = p_registration_id and member_id is null
  returning lower(guest_email) into v_email;
  if v_email is null then return false; end if;

  delete from public.email_log
  where template = 'event-registration' and lower(recipient_email) = v_email;
  return true;
end;
$$;

revoke execute on function public.remove_guest_registration(uuid) from public, anon;
grant execute on function public.remove_guest_registration(uuid) to authenticated;
