-- Card #116: the chair manages the mandates on a page, and a lost second
-- factor can be reset by the chair or the vice chair.

-- ---------------------------------------------------------------------------
-- 1. Mandates
-- ---------------------------------------------------------------------------
-- The same person cannot hold the same role twice (e.g. a form sent twice).
create unique index board_roles_one_open_mandate_idx on public.board_roles (member_id, role_id) where ends_on is null;

-- The association always keeps a chair, also later: until now the last chair
-- mandate could be ended today or on a later day, because it still ran on that
-- day, and nobody was chair afterwards. A day without a chair can only be
-- today or the day after the end of a chair mandate, so only these are checked.
create or replace function public.board_roles_keep_president()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_president uuid := (select id from public.board_role_types where code = 'president');
begin
  if old.role_id = v_president
    and (old.ends_on is null or old.ends_on >= current_date)
    and exists (
      select 1
      from (
        select current_date as day
        union
        select br.ends_on + 1 from public.board_roles br where br.role_id = v_president and br.ends_on >= current_date
      ) as days
      where not exists (
        select 1 from public.board_roles br
        where br.role_id = v_president
          and br.starts_on <= days.day
          and (br.ends_on is null or br.ends_on >= days.day)
      )
    )
  then
    raise exception 'The association must keep a current chair'
      using errcode = '23514'; -- check_violation
  end if;
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Second factor
-- ---------------------------------------------------------------------------
-- Checks the right, writes the audit trail and returns the login account whose
-- factors the server then deletes (Supabase Auth, secret key). Null: the member
-- has never signed in. Written before the deletion, so that no reset can stay
-- without an entry. Not for oneself: another person confirms who is asking.
create or replace function public.start_second_factor_reset(p_member_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_account uuid;
begin
  if not public.has_board_role(array['president', 'vice']) then
    raise exception 'Only the chair or the vice chair can reset a second factor' using errcode = '42501';
  end if;
  select m.auth_user_id into v_account from public.members m where m.id = p_member_id;
  if v_account = (select auth.uid()) then
    raise exception 'Nobody resets their own second factor' using errcode = '42501';
  end if;
  if v_account is null then return null; end if;

  insert into public.audit_log (actor, table_name, row_id, action)
  values ((select auth.uid()), 'second_factor', p_member_id, 'delete');
  return v_account;
end;
$$;

revoke execute on function public.start_second_factor_reset(uuid) from public, anon;
grant execute on function public.start_second_factor_reset(uuid) to authenticated;
