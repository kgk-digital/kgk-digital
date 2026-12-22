-- Card #90: invitation with notice period, attendance with proxies, and the
-- list of voters kept when an assembly is closed (statute § 6.1 and § 9).

-- Without a quorum the board calls a second assembly with the same agenda,
-- which decides whatever the number of members present (§ 6.1 g).
alter table public.assemblies
  add column repeats_assembly_id uuid unique references public.assemblies (id),
  -- Number of members on the day, set when the assembly is closed.
  add column member_count integer check (member_count >= 0),
  add constraint assemblies_repeat_is_another check (repeats_assembly_id <> id);

-- Right to vote on the day, set when the assembly is closed: a fee paid later
-- must not change the voters of a past assembly.
alter table public.attendance add column had_vote boolean;

-- Whole number of a rule in force today.
create or replace function public.rule_number(p_key text)
returns integer
language sql
stable
set search_path = ''
as $$
  select r.value::integer from public.rules r
  where r.key = p_key and r.effective_from <= current_date
  order by r.effective_from desc
  limit 1;
$$;

-- ---------------------------------------------------------------------------
-- Queue of group e-mails (specs § 7). A line is removed once sent: what was
-- sent stays in email_log, and no personal data stays here.
-- ---------------------------------------------------------------------------
create table public.email_queue (
  id uuid primary key default gen_random_uuid(),
  template text not null,
  locale text not null default 'de' check (locale in ('de', 'fr', 'en')),
  recipient_email text not null,
  first_name text not null,
  assembly_id uuid references public.assemblies (id) on delete cascade,
  attempts integer not null default 0,
  claimed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (template, assembly_id, recipient_email)
);
create index email_queue_created_at_idx on public.email_queue (created_at);
create index email_queue_assembly_id_idx on public.email_queue (assembly_id);

-- Closed: only the functions below and the server.
alter table public.email_queue enable row level security;
revoke all on public.email_queue from anon, authenticated;

-- Next e-mails to send, at most p_daily_limit per day (UTC) with those already
-- sent. A line whose sender died is offered again after 15 minutes; after three
-- attempts it stays in the table and is not offered any more.
create or replace function public.claim_email_queue(p_daily_limit integer)
returns setof public.email_queue
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_used integer;
begin
  -- One at a time, or two senders would both count the same free places.
  perform pg_advisory_xact_lock(hashtext('email_queue'));
  select
    (select count(*) from public.email_log where sent_at >= date_trunc('day', now() at time zone 'UTC') at time zone 'UTC')
    + (select count(*) from public.email_queue where claimed_at > now() - interval '15 minutes')
  into v_used;

  return query
  update public.email_queue q
  set claimed_at = now(), attempts = q.attempts + 1
  where q.id in (
    select w.id from public.email_queue w
    where w.attempts < 3 and (w.claimed_at is null or w.claimed_at <= now() - interval '15 minutes')
    order by w.created_at, w.id
    limit greatest(0, p_daily_limit - v_used)
  )
  returning q.*;
end;
$$;
revoke execute on function public.claim_email_queue(integer) from public, anon, authenticated;
grant execute on function public.claim_email_queue(integer) to service_role;

-- ---------------------------------------------------------------------------
-- 1. Invitation
-- ---------------------------------------------------------------------------
-- Answers: sent, not_possible (unknown, already invited, cancelled, over) or
-- too_late: less than assembly.notice_days before. The board can then decide to
-- invite all the same, with p_late = true.
create or replace function public.send_assembly_invitation(p_assembly_id uuid, p_late boolean default false)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_assembly record;
begin
  if not public.has_board_role(array['president', 'secretary']) then
    raise exception 'Only the chair or the secretary general invites' using errcode = '42501';
  end if;

  select a.id, a.held_at, a.fiscal_year, a.invitation_sent_at, s.code as status into v_assembly
  from public.assemblies a
  join public.assembly_statuses s on s.id = a.status_id
  where a.id = p_assembly_id
  for update of a;
  if not found or v_assembly.status <> 'scheduled' or v_assembly.invitation_sent_at is not null
    or v_assembly.held_at <= now() then
    return 'not_possible';
  end if;
  -- Days in Kaiserslautern, not times: invited on the 1st for the 8th is in time.
  if not p_late and (v_assembly.held_at at time zone 'Europe/Berlin')::date - public.rule_number('assembly.notice_days')
    < (now() at time zone 'Europe/Berlin')::date then
    return 'too_late';
  end if;

  insert into public.email_queue (template, recipient_email, first_name, assembly_id)
  select 'assembly-invitation', m.email, m.first_name, p_assembly_id
  from public.member_statuses(v_assembly.fiscal_year) ms
  join public.members m on m.id = ms.member_id
  where ms.status in ('active', 'dormant', 'honorary')
  on conflict do nothing;

  update public.assemblies set invitation_sent_at = now() where id = p_assembly_id;
  return 'sent';
end;
$$;

-- E-mails still to send, and those given up after three attempts.
create or replace function public.assembly_invitation_queue(p_assembly_id uuid)
returns table (waiting integer, failed integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (count(*) filter (where q.attempts < 3 or q.claimed_at > now() - interval '15 minutes'))::integer,
    (count(*) filter (where q.attempts >= 3 and (q.claimed_at is null or q.claimed_at <= now() - interval '15 minutes')))::integer
  from public.email_queue q
  where q.assembly_id = p_assembly_id and (select public.has_board_role(array['president', 'secretary']));
$$;

-- ---------------------------------------------------------------------------
-- 2. Attendance and proxies
-- ---------------------------------------------------------------------------
-- p_entries: [{"member": id, "status": "present" | "excused" | "absent", "proxy": id or null}]
-- Saves everything or nothing. Answers: saved, not_open (unknown, closed,
-- cancelled or before the day), invalid (unknown status, or no member),
-- proxy_of_present, proxy_absent or too_many_proxies.
create or replace function public.record_attendance(p_assembly_id uuid, p_entries jsonb)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_fiscal_year integer;
begin
  if not public.has_board_role(array['president', 'secretary']) then
    raise exception 'Only the chair or the secretary general records attendance' using errcode = '42501';
  end if;

  select a.fiscal_year into v_fiscal_year
  from public.assemblies a
  join public.assembly_statuses s on s.id = a.status_id
  where a.id = p_assembly_id and s.code in ('scheduled', 'in_progress')
    and (a.held_at at time zone 'Europe/Berlin')::date <= (now() at time zone 'Europe/Berlin')::date
  for update of a;
  if not found then
    return 'not_open';
  end if;

  if exists (
    select 1 from jsonb_to_recordset(p_entries) as e(member uuid, status text, proxy uuid)
    where e.member is null
      or not exists (select 1 from public.attendance_statuses s where s.code = e.status)
      or not exists (
        select 1 from public.member_statuses(v_fiscal_year) ms
        where ms.member_id = e.member and ms.status in ('active', 'dormant', 'honorary')
      )
  ) then
    return 'invalid';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_entries) as e(member uuid, status text, proxy uuid)
    where e.proxy is not null and e.status = 'present'
  ) then
    return 'proxy_of_present';
  end if;
  -- The holder votes in the room, so they must be there (and not the member itself).
  if exists (
    select 1 from jsonb_to_recordset(p_entries) as e(member uuid, status text, proxy uuid)
    where e.proxy is not null and not exists (
      select 1 from jsonb_to_recordset(p_entries) as h(member uuid, status text)
      where h.member = e.proxy and h.status = 'present'
    )
  ) then
    return 'proxy_absent';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_entries) as e(member uuid, status text, proxy uuid)
    where e.proxy is not null
    group by e.proxy
    having count(*) > public.rule_number('assembly.max_proxies')
  ) then
    return 'too_many_proxies';
  end if;

  insert into public.attendance (assembly_id, member_id, proxy_member_id, status_id, checked_in_at, created_by)
  select p_assembly_id, e.member, e.proxy, s.id, case when e.status = 'present' then now() end, (select auth.uid())
  from jsonb_to_recordset(p_entries) as e(member uuid, status text, proxy uuid)
  join public.attendance_statuses s on s.code = e.status
  on conflict (assembly_id, member_id) do update
  set proxy_member_id = excluded.proxy_member_id,
      status_id = excluded.status_id,
      -- The time of arrival stays when the list is saved again.
      checked_in_at = case when excluded.checked_in_at is not null
        then coalesce(attendance.checked_in_at, excluded.checked_in_at) end;
  return 'saved';
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Close, reopen, cancel
-- ---------------------------------------------------------------------------
-- Closing keeps the number of members and who had the right to vote. From then
-- on the assembly counts for the attendance of the year (§ 9).
-- Answers: done, not_possible or no_attendance (nobody marked present: the
-- assembly would otherwise take the vote away from everyone).
create or replace function public.change_assembly(p_assembly_id uuid, p_action text)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_assembly record;
  v_status text;
begin
  if not public.has_board_role(array['president', 'secretary']) then
    raise exception 'Only the chair or the secretary general changes assemblies' using errcode = '42501';
  end if;

  select a.held_at, a.fiscal_year, s.code as status into v_assembly
  from public.assemblies a
  join public.assembly_statuses s on s.id = a.status_id
  where a.id = p_assembly_id
  for update of a;
  if not found then
    return 'not_possible';
  end if;

  if p_action = 'close' and v_assembly.status in ('scheduled', 'in_progress') and v_assembly.held_at <= now() then
    if not exists (
      select 1 from public.attendance att
      join public.attendance_statuses s on s.id = att.status_id
      where att.assembly_id = p_assembly_id and s.code = 'present'
    ) then
      return 'no_attendance';
    end if;
    update public.attendance att
    set had_vote = v.voting_right = 'allowed'
    from public.voting_rights(v_assembly.fiscal_year, v_assembly.held_at) v
    where att.assembly_id = p_assembly_id and v.member_id = att.member_id;
    update public.assemblies
    set member_count = (
      select count(*) from public.member_statuses(v_assembly.fiscal_year) ms
      where ms.status in ('active', 'dormant', 'honorary')
    )
    where id = p_assembly_id;
    v_status := 'closed';
  elsif p_action = 'reopen' and v_assembly.status = 'closed' then
    -- To correct a mistake in the attendance.
    update public.attendance set had_vote = null where assembly_id = p_assembly_id;
    update public.assemblies set member_count = null where id = p_assembly_id;
    v_status := 'scheduled';
  elsif p_action = 'cancel' and v_assembly.status = 'scheduled' and v_assembly.held_at > now() then
    v_status := 'cancelled';
  else
    return 'not_possible';
  end if;

  update public.assemblies
  set status_id = (select id from public.assembly_statuses where code = v_status)
  where id = p_assembly_id;
  return 'done';
end;
$$;

revoke execute on function public.send_assembly_invitation(uuid, boolean) from public, anon;
revoke execute on function public.assembly_invitation_queue(uuid) from public, anon;
revoke execute on function public.record_attendance(uuid, jsonb) from public, anon;
revoke execute on function public.change_assembly(uuid, text) from public, anon;
grant execute on function public.send_assembly_invitation(uuid, boolean) to authenticated;
grant execute on function public.assembly_invitation_queue(uuid) to authenticated;
grant execute on function public.record_attendance(uuid, jsonb) to authenticated;
grant execute on function public.change_assembly(uuid, text) to authenticated;
