-- Card #125: e-mails in the language of the member (follow-up of T1, #47).

-- ---------------------------------------------------------------------------
-- 1. The language
-- ---------------------------------------------------------------------------
-- Empty: not known (imported members, before this card). Group e-mails are
-- then written in German, French and English, as before.
alter table public.members add column preferred_locale text
  check (preferred_locale in ('de', 'fr', 'en'));

-- Read like the other open columns (card #112).
grant select (preferred_locale) on public.members to authenticated;

-- Same function as in card #111, with the language among the fields a member
-- may change on "Mein Profil".
create or replace function public.members_guard_self_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_allowed constant text[] := array[
    'first_name', 'last_name', 'phone', 'address',
    'fee_category_id', 'wants_mentor', 'newsletter_opt_in', 'preferred_locale',
    'updated_at' -- set by members_set_updated_at
  ];
begin
  if (select auth.uid()) is null
    or public.has_board_role(array['president', 'secretary']) then
    return new;
  end if;

  if to_jsonb(new) - v_allowed is distinct from to_jsonb(old) - v_allowed then
    raise exception 'Only the chair or the secretary can change these fields'
      using errcode = '42501'; -- insufficient_privilege
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Membership application: the language of the form
-- ---------------------------------------------------------------------------
-- Same function as in card #77, with p_locale at the end.
drop function public.submit_membership_application(
  text, text, text, text, date, text, text, integer, boolean, boolean, boolean
);

create function public.submit_membership_application(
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
  p_newsletter_opt_in boolean,
  p_locale text default null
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
    wants_mentor, newsletter_opt_in, consent_at, guardian_consent_at, preferred_locale
  ) values (
    p_first_name, p_last_name, lower(p_email), nullif(p_phone, ''), p_birth_date, p_address,
    v_fee_category_id, p_joined_fiscal_year, v_pending_id,
    p_wants_mentor, p_newsletter_opt_in, now(),
    case when p_guardian_consent then now() end,
    case when p_locale in ('de', 'fr', 'en') then p_locale end
  );

  return 'created';
exception
  when unique_violation then
    return 'email_taken';
end;
$$;

revoke all on function public.submit_membership_application(
  text, text, text, text, date, text, text, integer, boolean, boolean, boolean, text
) from public, anon, authenticated;

grant execute on function public.submit_membership_application(
  text, text, text, text, date, text, text, integer, boolean, boolean, boolean, text
) to service_role;

-- ---------------------------------------------------------------------------
-- 3. Group e-mails: language of each line
-- ---------------------------------------------------------------------------
-- email_queue.locale is the language of the e-mail; payload.languageKnown says
-- whether it is the member's choice (one language) or the default (all three).

-- Same function as in card #90, with the language of each member.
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

  insert into public.email_queue (template, locale, recipient_email, first_name, assembly_id, payload)
  select 'assembly-invitation', coalesce(m.preferred_locale, 'de'), m.email, m.first_name, p_assembly_id,
    jsonb_build_object('languageKnown', m.preferred_locale is not null)
  from public.member_statuses(v_assembly.fiscal_year) ms
  join public.members m on m.id = ms.member_id
  where ms.status in ('active', 'dormant', 'honorary')
  on conflict do nothing;

  update public.assemblies set invitation_sent_at = now() where id = p_assembly_id;
  return 'sent';
end;
$$;

-- Same function as in card #47, with the language of each member.
create or replace function public.queue_fee_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_due date;
  v_days integer;
  v_today date := (now() at time zone 'Europe/Berlin')::date;
  v_year integer := public.current_fiscal_year();
  v_count integer;
begin
  select (value #>> '{}')::date into v_due from public.settings where key = 'fee.due_date';
  select (value #>> '{}')::integer into v_days from public.settings where key = 'fee.reminder_days_before';
  if v_due is null or v_days is null or v_today < v_due - v_days or v_today > v_due then
    return 0;
  end if;

  with due as (
    select m.id, m.email, m.first_name, m.preferred_locale, public.member_fee(m.id) as amount
    from public.member_statuses(v_year) ms
    join public.members m on m.id = ms.member_id
    where ms.status = 'dormant'
      and not exists (
        select 1
        from public.payments p
        join public.payment_states s on s.id = p.state_id
        where p.member_id = m.id and p.fiscal_year = v_year and s.code = 'declared'
      )
  ),
  marked as (
    insert into public.fee_reminders (member_id, fiscal_year)
    select id, v_year from due
    on conflict do nothing
    returning member_id
  ),
  queued as (
    insert into public.email_queue (template, locale, recipient_email, first_name, payload)
    select 'fee-reminder', coalesce(d.preferred_locale, 'de'), d.email, d.first_name,
      jsonb_build_object('memberId', d.id, 'fiscalYear', v_year, 'amount', d.amount, 'dueDate', v_due,
        'languageKnown', d.preferred_locale is not null)
    from due d
    join marked k on k.member_id = d.id
    returning 1
  )
  select count(*) into v_count from queued;
  return v_count;
end;
$$;
