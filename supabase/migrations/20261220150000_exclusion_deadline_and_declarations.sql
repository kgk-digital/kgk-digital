-- Card #118: exclusion only after the deadline of the board, and a check of
-- what a member declares as paid.

-- ---------------------------------------------------------------------------
-- 1. Exclusion (statute § 4 (1); client, 19 and 20.12.2026)
-- ---------------------------------------------------------------------------
-- Last fiscal year that counts as unpaid when its fee is missing: the running
-- year once the deadline of the board (setting fee.due_date) has passed, else
-- the year before. Without a deadline, or with one of another fiscal year, the
-- running year counts when it is over. Same as lastCountedFiscalYear() in
-- domain/rules.
create or replace function public.last_counted_fiscal_year()
returns integer
language sql
stable
set search_path = ''
as $$
  with today as (
    select (now() at time zone 'Europe/Berlin')::date as day, public.current_fiscal_year() as fiscal_year
  ),
  deadline as (
    select case when pg_input_is_valid(s.value #>> '{}', 'date') then (s.value #>> '{}')::date end as day
    from public.settings s where s.key = 'fee.due_date'
  )
  select case
    when exists (
      select 1 from deadline d
      where d.day < t.day
        and public.fiscal_year_of(d.day, (select fiscal_year_start_month from public.statute_rules())) = t.fiscal_year
    ) then t.fiscal_year
    else t.fiscal_year - 1
  end
  from today t;
$$;

-- Same function as in card #65 with one more value: the years after
-- last_counted_year are not over yet and never exclude. Dropped first, or the
-- database would keep both versions.
drop function public.compute_member_status(text, boolean, integer, integer[], integer, integer);
create function public.compute_member_status(
  admission text,               -- admission_statuses.code
  is_honorary boolean,
  joined_fiscal_year integer,
  paid_fiscal_years integer[],  -- fiscal years whose fee is confirmed
  fiscal_year integer,
  dormant_years_to_exclusion integer,
  last_counted_year integer default null  -- null: every year counts
)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  unpaid_in_a_row integer := 0;
  y integer;
begin
  if fiscal_year < joined_fiscal_year then return null; end if;
  if admission = 'pending' then return 'pending'; end if;
  if admission = 'rejected' then return 'rejected'; end if;
  if is_honorary then return 'honorary'; end if;

  -- Exclusion is final: a later payment does not bring the member back, a new
  -- written application is required (same as domain/rules).
  for y in joined_fiscal_year .. least(fiscal_year, last_counted_year) loop
    if y = any (coalesce(paid_fiscal_years, '{}')) then
      unpaid_in_a_row := 0;
    else
      unpaid_in_a_row := unpaid_in_a_row + 1;
      if unpaid_in_a_row >= dormant_years_to_exclusion then return 'excluded'; end if;
    end if;
  end loop;

  if fiscal_year = any (coalesce(paid_fiscal_years, '{}')) then return 'active'; end if;
  return 'dormant';
end;
$$;

-- The register, the quorum and the voting right all read this function.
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
  join public.admission_statuses s on s.id = m.admission_status_id;
$$;

-- ---------------------------------------------------------------------------
-- 2. Declaration of a member
-- ---------------------------------------------------------------------------
-- The fee of a member, from the settings. Null when the setting is missing.
create or replace function public.member_fee(p_member_id uuid)
returns numeric
language sql
stable
set search_path = ''
as $$
  select (s.value ->> 'amount')::numeric
  from public.members m
  join public.fee_categories c on c.id = m.fee_category_id
  join public.settings s on s.key = 'fee.' || c.code
  where m.id = p_member_id;
$$;

-- The app computes the same values, but a member can also call the API
-- directly. Runs with the rights of the caller, who sees their own record.
create or replace function public.can_declare_fee(p_member_id uuid, p_fiscal_year integer, p_amount numeric)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.members m
    join public.member_statuses(public.current_fiscal_year()) ms on ms.member_id = m.id
    where m.id = p_member_id
      and ms.status in ('active', 'dormant')
      and p_fiscal_year between m.joined_fiscal_year and public.current_fiscal_year()
      and p_amount = public.member_fee(m.id)
  );
$$;

revoke execute on function public.member_fee(uuid) from public, anon;
revoke execute on function public.can_declare_fee(uuid, integer, numeric) from public, anon;
grant execute on function public.member_fee(uuid) to authenticated;
grant execute on function public.can_declare_fee(uuid, integer, numeric) to authenticated;

drop policy payments_insert_own on public.payments;
create policy payments_insert_own on public.payments
  for insert to authenticated
  with check (
    member_id = (select public.current_member_id())
    and state_id = (select s.id from public.payment_states s where s.code = 'declared')
    and confirmed_by is null
    and confirmed_at is null
    and provider_ref is null
    and (created_by is null or created_by = (select auth.uid()))
    and public.can_declare_fee(member_id, fiscal_year, amount)
  );

-- ---------------------------------------------------------------------------
-- 3. Confirmation: the amount due is the fee, not what was declared
-- ---------------------------------------------------------------------------
create or replace function public.decide_payment(p_payment_id uuid, p_confirm boolean)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_payment public.payments;
  v_decision text := case when p_confirm then 'confirmed' else 'rejected' end;
begin
  if p_confirm is null then
    raise exception 'A decision is required' using errcode = '22004'; -- null_value_not_allowed
  end if;
  if not public.has_board_role(array['treasurer', 'president']) then
    raise exception 'Only the treasurer or the chair can decide on a payment'
      using errcode = '42501'; -- insufficient_privilege
  end if;

  -- Only an open declaration: a decision is final (canChangePaymentState() in
  -- domain/fees). Two clicks at the same moment: the second one finds nothing.
  update public.payments p
  set state_id = (select s.id from public.payment_states s where s.code = v_decision),
      confirmed_by = (select auth.uid()),
      confirmed_at = now()
  where p.id = p_payment_id
    and p.state_id = (select s.id from public.payment_states s where s.code = 'declared')
  returning p.* into v_payment;

  if not found then return 'not_open'; end if;

  if p_confirm then
    -- The year becomes paid; the row may not exist yet. A year that is already
    -- paid keeps its first date.
    insert into public.memberships as ms (member_id, fiscal_year, amount_due, paid, paid_at)
    values (v_payment.member_id, v_payment.fiscal_year,
      coalesce(public.member_fee(v_payment.member_id), v_payment.amount), true, now())
    on conflict (member_id, fiscal_year) do update
      set paid = true, paid_at = now()
      where not ms.paid;
  end if;

  return v_decision;
end;
$$;
