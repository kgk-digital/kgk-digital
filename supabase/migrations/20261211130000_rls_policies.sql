-- Card #62, part 1: who may read and write what (Row Level Security, specs § 6).
--
-- Every table already has RLS on and no policy, so nothing is reachable through
-- the API. This migration opens exactly what each role needs:
--   - visitor (anon): the reference lists only;
--   - member (authenticated): their own data;
--   - board: everything, but only with the second factor (aal2).
-- Rights always come from board_roles, never from a list of e-mails.
-- The server with the secret key (service_role) bypasses RLS: keep it for
-- server-side jobs only.
--
-- Tables of cards #60 / #61 add their own policies with the same helpers.

-- ---------------------------------------------------------------------------
-- Helpers. security definer: they read members / board_roles even though RLS
-- hides those rows from the caller, and they only ever answer about the caller.
-- (A policy on members that queried members directly would loop forever.)
-- ---------------------------------------------------------------------------

-- Id of the signed-in user's member record, null if there is none.
create or replace function public.current_member_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.id from public.members m where m.auth_user_id = (select auth.uid());
$$;

-- True when the session was confirmed with the second factor (TOTP, card #66).
create or replace function public.is_aal2()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal') = 'aal2', false);
$$;

-- Board rights: a board role today AND the second factor in this session.
-- A board member signed in with the e-mail link only (aal1) is a plain member
-- for the database, even if they call the API by hand.
create or replace function public.has_board_access()
returns boolean
language sql
stable
set search_path = ''
as $$
  select public.is_aal2() and public.is_board_member();
$$;

-- Same, for one of the given roles only (e.g. the treasurer for payments).
create or replace function public.has_board_role(role_codes text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_aal2() and exists (
    select 1
    from public.board_roles br
    join public.board_role_types t on t.id = br.role_id
    join public.members m on m.id = br.member_id
    where m.auth_user_id = (select auth.uid())
      and t.code = any (role_codes)
      and br.starts_on <= current_date
      and (br.ends_on is null or br.ends_on >= current_date)
  );
$$;

revoke execute on function public.current_member_id() from public, anon;
revoke execute on function public.is_aal2() from public, anon;
revoke execute on function public.has_board_access() from public, anon;
revoke execute on function public.has_board_role(text[]) from public, anon;
grant execute on function public.current_member_id() to authenticated;
grant execute on function public.is_aal2() to authenticated;
grant execute on function public.has_board_access() to authenticated;
grant execute on function public.has_board_role(text[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Reference lists: readable by everyone (the public membership form shows the
-- fee categories). Changed by migrations only: no write policy.
-- ---------------------------------------------------------------------------
create policy admission_statuses_select on public.admission_statuses
  for select to anon, authenticated using (true);
create policy fee_categories_select on public.fee_categories
  for select to anon, authenticated using (true);
create policy payment_methods_select on public.payment_methods
  for select to anon, authenticated using (true);
create policy payment_states_select on public.payment_states
  for select to anon, authenticated using (true);
create policy board_role_types_select on public.board_role_types
  for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
-- members: a member reads and edits their own record, the board all of them.
-- ---------------------------------------------------------------------------
create policy members_select on public.members
  for select to authenticated
  using (auth_user_id = (select auth.uid()) or (select public.has_board_access()));

-- New members are added by the board (the public membership form, card A1,
-- goes through the server).
create policy members_insert on public.members
  for insert to authenticated
  with check ((select public.has_board_access()));

create policy members_update on public.members
  for update to authenticated
  using (auth_user_id = (select auth.uid()) or (select public.has_board_access()))
  with check (auth_user_id = (select auth.uid()) or (select public.has_board_access()));

-- No delete policy: nobody deletes a member through the API. A GDPR request
-- will anonymise the record instead (chair or secretary, decided by the client
-- on 17.12.2026), so that fees, donations and receipts stay 10 years.

-- RLS works on whole rows: it cannot say "a member may change their phone but
-- not their admission status". This trigger does, for members editing their
-- own record. The board and the server (no signed-in user) are not limited.
create or replace function public.members_guard_self_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or public.has_board_access() then
    return new;
  end if;

  if new.auth_user_id is distinct from old.auth_user_id
    or new.email is distinct from old.email
    or new.birth_date is distinct from old.birth_date
    or new.fee_category_id is distinct from old.fee_category_id
    or new.joined_fiscal_year is distinct from old.joined_fiscal_year
    or new.admission_status_id is distinct from old.admission_status_id
    or new.admitted_at_assembly_id is distinct from old.admitted_at_assembly_id
    or new.is_honorary is distinct from old.is_honorary
    or new.consent_at is distinct from old.consent_at
    or new.created_at is distinct from old.created_at
    or new.created_by is distinct from old.created_by
  then
    raise exception 'Only the board can change these fields'
      using errcode = '42501'; -- insufficient_privilege
  end if;

  return new;
end;
$$;

create trigger members_guard_self_update before update on public.members
  for each row execute function public.members_guard_self_update();

-- ---------------------------------------------------------------------------
-- memberships: a member reads their own years, the board manages them.
-- ---------------------------------------------------------------------------
create policy memberships_select on public.memberships
  for select to authenticated
  using (member_id = (select public.current_member_id()) or (select public.has_board_access()));

create policy memberships_insert on public.memberships
  for insert to authenticated
  with check ((select public.has_board_access()));

create policy memberships_update on public.memberships
  for update to authenticated
  using ((select public.has_board_access()))
  with check ((select public.has_board_access()));

create policy memberships_delete on public.memberships
  for delete to authenticated
  using ((select public.has_board_access()));

-- Whether a year is paid is the treasurer's decision, like confirming a payment
-- (chair as backup). Otherwise any board member could mark a year as paid
-- without a payment. RLS cannot compare the old and the new row: a trigger does.
-- The server (no signed-in user) is not limited.
create or replace function public.memberships_guard_paid()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is null
    or public.has_board_role(array['treasurer', 'president'])
  then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.paid or new.paid_at is not null then
      raise exception 'Only the treasurer or the chair can mark a membership as paid'
        using errcode = '42501'; -- insufficient_privilege
    end if;
  elsif new.paid is distinct from old.paid
    or new.paid_at is distinct from old.paid_at
    -- A paid year must not be moved to another member or another year either.
    or (old.paid and (new.member_id is distinct from old.member_id
      or new.fiscal_year is distinct from old.fiscal_year))
  then
    raise exception 'Only the treasurer or the chair can mark a membership as paid'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger memberships_guard_paid before insert or update on public.memberships
  for each row execute function public.memberships_guard_paid();

-- ---------------------------------------------------------------------------
-- payments: a member declares a payment, the treasurer confirms or rejects it.
-- Only the treasurer, the chair and the auditors (Kassenprüfung) see the
-- payments of others (client decision of 17.12.2026).
-- No delete policy: accounting records are kept (PRD § 7); a wrong
-- declaration is rejected, not deleted.
-- ---------------------------------------------------------------------------
create policy payments_select on public.payments
  for select to authenticated
  using (
    member_id = (select public.current_member_id())
    or (select public.has_board_role(array['treasurer', 'president', 'auditor']))
  );

-- A member can only declare their own payment, as "declared", unconfirmed.
create policy payments_insert_own on public.payments
  for insert to authenticated
  with check (
    member_id = (select public.current_member_id())
    and state_id = (select s.id from public.payment_states s where s.code = 'declared')
    and confirmed_by is null
    and confirmed_at is null
    and provider_ref is null
    and (created_by is null or created_by = (select auth.uid()))
  );

-- Recording a payment for a member (e.g. cash at an event): treasurer, with the
-- chair as backup. Other board members record nothing (client, 17.12.2026).
create policy payments_insert_board on public.payments
  for insert to authenticated
  with check ((select public.has_board_role(array['treasurer', 'president'])));

-- Confirming or rejecting money: treasurer, with the chair as backup.
create policy payments_update on public.payments
  for update to authenticated
  using ((select public.has_board_role(array['treasurer', 'president'])))
  with check ((select public.has_board_role(array['treasurer', 'president'])));

-- ---------------------------------------------------------------------------
-- board_roles: every member sees who is on the board; only the chair records
-- the mandates after each election (client, 17.12.2026), so nobody can give
-- themselves a role such as treasurer.
-- ---------------------------------------------------------------------------
create policy board_roles_select on public.board_roles
  for select to authenticated using (true);

create policy board_roles_insert on public.board_roles
  for insert to authenticated
  with check ((select public.has_board_role(array['president'])));

create policy board_roles_update on public.board_roles
  for update to authenticated
  using ((select public.has_board_role(array['president'])))
  with check ((select public.has_board_role(array['president'])));

create policy board_roles_delete on public.board_roles
  for delete to authenticated
  using ((select public.has_board_role(array['president'])));

-- The association always keeps a chair: the last current chair mandate cannot
-- be removed, ended or changed into another role (client, 17.12.2026).
-- A new chair is recorded first, then the old mandate is ended (two statements).
create or replace function public.board_roles_keep_president()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_president uuid := (select id from public.board_role_types where code = 'president');
begin
  if old.role_id = v_president
    and old.starts_on <= current_date
    and (old.ends_on is null or old.ends_on >= current_date)
    and not exists (
      select 1 from public.board_roles br
      where br.role_id = v_president
        and br.starts_on <= current_date
        and (br.ends_on is null or br.ends_on >= current_date)
    )
  then
    raise exception 'The association must keep a current chair'
      using errcode = '23514'; -- check_violation
  end if;
  return null;
end;
$$;

create constraint trigger board_roles_keep_president
  after update or delete on public.board_roles
  for each row execute function public.board_roles_keep_president();
