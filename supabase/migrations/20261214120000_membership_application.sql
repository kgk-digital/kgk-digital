-- Card #77: save a membership application (PRD A1–A3, statute § 3.1).

-- Date on which an applicant under membership.guardian_until_age confirmed
-- that the legal guardian agrees. Null for adults.
alter table public.members add column guardian_consent_at timestamptz;

-- Same function as in card #62 (RLS), plus guardian_consent_at: a member must
-- not be able to change this date on their own record. The trigger exists already.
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
    or new.guardian_consent_at is distinct from old.guardian_consent_at
    or new.created_at is distinct from old.created_at
    or new.created_by is distinct from old.created_by
  then
    raise exception 'Only the board can change these fields'
      using errcode = '42501'; -- insufficient_privilege
  end if;

  return new;
end;
$$;

-- Saves one application with the status "pending" (until the assembly
-- decides, card #85). The Server Action has already checked every field
-- (age, guardian, residence, consents) with the rules of the day; this
-- function only writes, in one transaction.
--
-- Returns 'created', or 'email_taken' when a member or applicant already
-- uses this e-mail (unique index members_email_unique, case ignored).
--
-- security definer: visitors have no right on members (RLS, card #62).
-- Only the server may call it, with the secret key (service_role).
create or replace function public.submit_membership_application(
  p_first_name text,
  p_last_name text,
  p_email text,
  p_phone text,
  p_birth_date date,
  p_address text,
  p_fee_category text,
  p_joined_fiscal_year integer,
  p_guardian_consent boolean,
  p_wants_mentor boolean,
  p_newsletter_opt_in boolean
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fee_category_id uuid;
  v_pending_id uuid;
begin
  select id into v_fee_category_id from public.fee_categories where code = p_fee_category;
  if v_fee_category_id is null then
    raise exception 'unknown fee category: %', p_fee_category using errcode = '22023';
  end if;

  select id into strict v_pending_id from public.admission_statuses where code = 'pending';

  insert into public.members (
    first_name, last_name, email, phone, birth_date, address,
    fee_category_id, joined_fiscal_year, admission_status_id,
    wants_mentor, newsletter_opt_in, consent_at, guardian_consent_at
  ) values (
    p_first_name, p_last_name, lower(p_email), nullif(p_phone, ''), p_birth_date, p_address,
    v_fee_category_id, p_joined_fiscal_year, v_pending_id,
    p_wants_mentor, p_newsletter_opt_in, now(),
    case when p_guardian_consent then now() end
  );

  return 'created';
exception
  when unique_violation then
    return 'email_taken';
end;
$$;

revoke all on function public.submit_membership_application(
  text, text, text, text, date, text, text, integer, boolean, boolean, boolean
) from public, anon, authenticated;

grant execute on function public.submit_membership_application(
  text, text, text, text, date, text, text, integer, boolean, boolean, boolean
) to service_role;
