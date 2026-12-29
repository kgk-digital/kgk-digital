-- Card #129: volunteer tasks members can sign up for (from Armand's demo, #120,
-- project KGK Youth). The whole board publishes tasks, optionally linked to an
-- activity; members sign up and sign off; afterwards the board records the
-- hours, which each member sees per fiscal year in their area.

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------
create table public.volunteer_tasks (
  id uuid primary key default gen_random_uuid(),
  -- The activity the task belongs to, if any. The task stays when the
  -- activity is deleted.
  event_id uuid references public.events (id) on delete set null,
  title_de text not null check (length(title_de) between 1 and 120),
  title_fr text check (length(title_fr) <= 120),
  title_en text check (length(title_en) <= 120),
  -- What to bring, whom to ask: in any language.
  note text check (length(note) <= 500),
  location text check (length(location) <= 200),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  needed integer not null check (needed between 1 and 500),
  -- A cancelled task stays visible to those who had signed up.
  cancelled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create index volunteer_tasks_starts_at_idx on public.volunteer_tasks (starts_at);
create index volunteer_tasks_event_id_idx on public.volunteer_tasks (event_id);

create trigger volunteer_tasks_set_updated_at before update on public.volunteer_tasks
  for each row execute function public.set_updated_at();

-- One line per helper. Deleted with the member (GDPR) or with the task.
create table public.volunteer_signups (
  task_id uuid not null references public.volunteer_tasks (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  -- Set by the board after the task: hours actually helped. Null = not yet.
  hours numeric(4, 1) check (hours >= 0 and hours <= 24),
  created_at timestamptz not null default now(),
  primary key (task_id, member_id)
);

create index volunteer_signups_member_id_idx on public.volunteer_signups (member_id);

-- ---------------------------------------------------------------------------
-- 2. Rights
-- ---------------------------------------------------------------------------
-- Tasks: admitted members and the board read; the whole board writes (like
-- the activities, card #89).
alter table public.volunteer_tasks enable row level security;
create policy volunteer_tasks_select on public.volunteer_tasks
  for select to authenticated
  using ((select public.is_admitted_member()) or (select public.has_board_access()));
create policy volunteer_tasks_insert on public.volunteer_tasks
  for insert to authenticated with check ((select public.has_board_access()));
create policy volunteer_tasks_update on public.volunteer_tasks
  for update to authenticated
  using ((select public.has_board_access()))
  with check ((select public.has_board_access()));
-- Only a task nobody signed up for can be deleted; the others are cancelled.
create policy volunteer_tasks_delete on public.volunteer_tasks
  for delete to authenticated
  using (
    (select public.has_board_access())
    and not exists (select 1 from public.volunteer_signups s where s.task_id = volunteer_tasks.id)
  );

-- Signups: a member sees their own lines, the board sees all and records the
-- hours. Signing up and off only through the functions below.
alter table public.volunteer_signups enable row level security;
create policy volunteer_signups_select on public.volunteer_signups
  for select to authenticated
  using (member_id = (select public.current_member_id()) or (select public.has_board_access()));
create policy volunteer_signups_update on public.volunteer_signups
  for update to authenticated
  using ((select public.has_board_access()))
  with check ((select public.has_board_access()));
revoke insert, update, delete on public.volunteer_signups from authenticated;
grant update (hours) on public.volunteer_signups to authenticated;

-- Changes to the tasks are traced like the other tables of the association.
-- Not the signups: who helped stays in the table itself and goes with the
-- member, no copy in the log.
create trigger volunteer_tasks_audit after insert or update or delete on public.volunteer_tasks
  for each row execute function public.audit_row();

-- ---------------------------------------------------------------------------
-- 3. Signing up and off
-- ---------------------------------------------------------------------------
-- Answers: signed_up, not_member, not_found, closed, full.
create or replace function public.volunteer_sign_up(p_task_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid := (select public.current_member_id());
  v_task record;
  v_taken integer;
begin
  if v_member is null or not public.is_admitted_member() then
    return 'not_member';
  end if;

  -- The lock makes two people wait for each other: the last place is given once.
  select t.needed, t.starts_at, t.cancelled into v_task
  from public.volunteer_tasks t
  where t.id = p_task_id
  for update;

  if not found then
    return 'not_found';
  end if;
  if v_task.cancelled or v_task.starts_at <= now() then
    return 'closed';
  end if;
  if exists (select 1 from public.volunteer_signups where task_id = p_task_id and member_id = v_member) then
    return 'signed_up';
  end if;

  select count(*) into v_taken from public.volunteer_signups where task_id = p_task_id;
  if v_taken >= v_task.needed then
    return 'full';
  end if;

  insert into public.volunteer_signups (task_id, member_id) values (p_task_id, v_member);
  return 'signed_up';
end;
$$;

-- False when there was nothing to sign off from, or the task has started.
create or replace function public.volunteer_sign_off(p_task_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid := (select public.current_member_id());
begin
  delete from public.volunteer_signups s
  using public.volunteer_tasks t
  where s.task_id = p_task_id
    and s.member_id = v_member
    and t.id = s.task_id
    and t.starts_at > now();
  return found;
end;
$$;

-- How many helpers each task has, for members, who only see their own lines.
create or replace function public.volunteer_task_counts()
returns table (task_id uuid, taken integer)
language sql
stable
security definer
set search_path = ''
as $$
  select s.task_id, count(*)::integer
  from public.volunteer_signups s
  where public.is_admitted_member() or public.has_board_access()
  group by s.task_id;
$$;

revoke execute on function public.volunteer_sign_up(uuid) from public, anon;
revoke execute on function public.volunteer_sign_off(uuid) from public, anon;
revoke execute on function public.volunteer_task_counts() from public, anon;
grant execute on function public.volunteer_sign_up(uuid) to authenticated;
grant execute on function public.volunteer_sign_off(uuid) to authenticated;
grant execute on function public.volunteer_task_counts() to authenticated;

-- ---------------------------------------------------------------------------
-- Erasure of a member
-- ---------------------------------------------------------------------------
-- Erasure on request (card #124): sign-ups for tasks to come are deleted, so
-- the place is free again. Hours of past tasks stay; the member record is
-- anonymous by then.
-- A trigger on the marker of anonymise_member(), so each feature cleans its
-- own data and the function itself stays as it is.
create or replace function public.erase_future_volunteer_signups()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.volunteer_signups s
  using public.volunteer_tasks t
  where t.id = s.task_id and s.member_id = new.id and t.starts_at > now();
  return null;
end;
$$;
revoke execute on function public.erase_future_volunteer_signups() from public, anon, authenticated;

create trigger members_erase_future_signups
  after update of anonymised_at on public.members
  for each row
  when (old.anonymised_at is null and new.anonymised_at is not null)
  execute function public.erase_future_volunteer_signups();
