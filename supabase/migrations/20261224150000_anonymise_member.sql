-- Card #124: erasure on request (GDPR Art. 17), decided with the client on
-- 24.12.2026. The member record is made anonymous instead of deleted: payments
-- stay for the accounts (§ 147 AO, 10 years) without the name. Only the chair
-- or the secretary general does it, with the second factor; every erasure is
-- logged, and the member gets an answer within one month (Art. 12 (3)).

-- ---------------------------------------------------------------------------
-- 1. Marker on the member
-- ---------------------------------------------------------------------------
alter table public.members add column anonymised_at timestamptz;
-- Read like the other open columns (card #112).
grant select (anonymised_at) on public.members to authenticated;

-- Same function as in card #118: an anonymised person is no member any more,
-- so the register, the quorum and the voting rights leave them out.
create or replace function public.member_statuses(for_fiscal_year integer)
returns table (member_id uuid, fiscal_year integer, status text)
language sql
stable
set search_path = ''
as $$
  select
    m.id,
    for_fiscal_year,
    public.compute_member_status(
      s.code,
      m.is_honorary,
      m.joined_fiscal_year,
      array(
        select ms.fiscal_year from public.memberships ms
        where ms.member_id = m.id and ms.paid
      ),
      for_fiscal_year,
      (select dormant_years_to_exclusion from public.statute_rules()),
      (select public.last_counted_fiscal_year())
    )
  from public.members m
  join public.admission_statuses s on s.id = m.admission_status_id
  where m.anonymised_at is null;
$$;

-- ---------------------------------------------------------------------------
-- 2. Login accounts that can be deleted
-- ---------------------------------------------------------------------------
-- The server deletes the login account after the erasure. These columns of the
-- first migrations pointed to it without "on delete", so the account of
-- anybody who ever confirmed a payment or created a row could not be deleted,
-- and the real address stayed in auth.users. Like every later table: the row
-- stays, the account is forgotten.
alter table public.admission_statuses
  drop constraint admission_statuses_created_by_fkey,
  add constraint admission_statuses_created_by_fkey foreign key (created_by) references auth.users (id) on delete set null;
alter table public.fee_categories
  drop constraint fee_categories_created_by_fkey,
  add constraint fee_categories_created_by_fkey foreign key (created_by) references auth.users (id) on delete set null;
alter table public.payment_methods
  drop constraint payment_methods_created_by_fkey,
  add constraint payment_methods_created_by_fkey foreign key (created_by) references auth.users (id) on delete set null;
alter table public.payment_states
  drop constraint payment_states_created_by_fkey,
  add constraint payment_states_created_by_fkey foreign key (created_by) references auth.users (id) on delete set null;
alter table public.members
  drop constraint members_created_by_fkey,
  add constraint members_created_by_fkey foreign key (created_by) references auth.users (id) on delete set null;
alter table public.memberships
  drop constraint memberships_created_by_fkey,
  add constraint memberships_created_by_fkey foreign key (created_by) references auth.users (id) on delete set null;
alter table public.payments
  drop constraint payments_created_by_fkey,
  add constraint payments_created_by_fkey foreign key (created_by) references auth.users (id) on delete set null,
  drop constraint payments_confirmed_by_fkey,
  add constraint payments_confirmed_by_fkey foreign key (confirmed_by) references auth.users (id) on delete set null,
  -- A decision keeps its date when the account of the treasurer is deleted;
  -- an account without a date is still impossible.
  drop constraint payments_check,
  add constraint payments_confirmed_check check (confirmed_by is null or confirmed_at is not null);

-- ---------------------------------------------------------------------------
-- 3. Log of the erasures
-- ---------------------------------------------------------------------------
-- Who did it and when, without any data of the person (that is the point).
create table public.member_erasures (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete restrict,
  request_received_on date not null,
  erased_at timestamptz not null default now(),
  erased_by_member_id uuid references public.members (id) on delete set null
);
create index member_erasures_member_id_idx on public.member_erasures (member_id);
create index member_erasures_erased_by_idx on public.member_erasures (erased_by_member_id);

alter table public.member_erasures enable row level security;
create policy member_erasures_select on public.member_erasures
  for select to authenticated
  using ((select public.has_board_role(array['president', 'secretary'])));
-- Written only by anonymise_member().
revoke insert, update, delete, truncate on public.member_erasures from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. The erasure
-- ---------------------------------------------------------------------------
-- Answer: {"outcome": ..., "authUserId": ...}. authUserId is the login account
-- the server must delete next (Supabase Auth, with the secret key).
-- Outcomes: erased, not_found, already, board_member (end the mandate first),
-- bad_date (request in the future).
create or replace function public.anonymise_member(p_member_id uuid, p_request_received_on date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member record;
begin
  if not public.has_board_role(array['president', 'secretary']) then
    raise exception 'Only the chair or the secretary general erases a member' using errcode = '42501';
  end if;
  if p_request_received_on is null or p_request_received_on > (now() at time zone 'Europe/Berlin')::date then
    return jsonb_build_object('outcome', 'bad_date');
  end if;

  select id, email, auth_user_id, anonymised_at into v_member
  from public.members where id = p_member_id
  for update;
  if not found then
    return jsonb_build_object('outcome', 'not_found');
  end if;
  if v_member.anonymised_at is not null then
    return jsonb_build_object('outcome', 'already');
  end if;
  if exists (
    select 1 from public.board_roles br
    where br.member_id = p_member_id
      and br.starts_on <= current_date and (br.ends_on is null or br.ends_on >= current_date)
  ) then
    return jsonb_build_object('outcome', 'board_member');
  end if;

  update public.members set
    first_name = 'Gelöscht',
    last_name = 'Gelöscht',
    email = 'geloescht-' || id || '@invalid',
    phone = null,
    birth_date = '1900-01-01',
    address = 'Gelöscht',
    wants_mentor = false,
    newsletter_opt_in = false,
    auth_user_id = null,
    anonymised_at = now()
  where id = p_member_id;

  -- The audit trail kept every version of the record: only the fact stays.
  update public.audit_log
  set before = case when before is null then null else jsonb_build_object('anonymised', true) end,
      after = case when after is null then null else jsonb_build_object('anonymised', true) end
  where table_name = 'members' and row_id = p_member_id;

  -- Other places with the address: e-mails sent and waiting, messages written,
  -- sign-ups for events as a guest (before joining, card #72).
  delete from public.email_log where lower(recipient_email) = lower(v_member.email);
  delete from public.email_queue where lower(recipient_email) = lower(v_member.email);
  delete from public.messages where lower(sender_email) = lower(v_member.email);
  delete from public.registrations where member_id is null and lower(guest_email) = lower(v_member.email);

  insert into public.member_erasures (member_id, request_received_on, erased_by_member_id)
  values (p_member_id, p_request_received_on, public.current_member_id());

  return jsonb_build_object('outcome', 'erased', 'authUserId', v_member.auth_user_id);
end;
$$;

revoke execute on function public.anonymise_member(uuid, date) from public, anon;
grant execute on function public.anonymise_member(uuid, date) to authenticated;
