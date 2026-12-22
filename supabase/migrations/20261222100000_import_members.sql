-- Card #96: import of the register the secretary kept so far.

-- Saves the members of the file as admitted, with the fiscal years they have
-- already paid. scripts/import-members.mts has checked every value before.
-- One call is one transaction: every member is saved, or none (an e-mail that
-- is already registered, for example, stops the whole import).
--
-- Without the paid years the status would be wrong: it is computed from
-- memberships, and two unpaid years in a row exclude (statute § 4 (1)).
-- No row in payments: nobody confirmed these payments on the platform, and the
-- method and the date are not known. amount_due is the fee of today, and
-- paid_at the time of the import.
--
-- security definer, and only for the server with the secret key.
create or replace function public.import_members(p_members jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb;
  v_member_id uuid;
  v_category_id uuid;
  v_admitted_id uuid;
  v_count integer := 0;
begin
  select id into strict v_admitted_id from public.admission_statuses where code = 'admitted';

  for v_row in select value from jsonb_array_elements(p_members) loop
    select id into v_category_id from public.fee_categories where code = v_row ->> 'feeCategory';
    if v_category_id is null then
      raise exception 'unknown fee category' using errcode = '22023';
    end if;

    insert into public.members (
      first_name, last_name, email, phone, birth_date, address,
      fee_category_id, joined_fiscal_year, admission_status_id,
      is_honorary, newsletter_opt_in, consent_at
    ) values (
      v_row ->> 'firstName', v_row ->> 'lastName', lower(v_row ->> 'email'), nullif(v_row ->> 'phone', ''),
      (v_row ->> 'birthDate')::date, v_row ->> 'address',
      v_category_id, (v_row ->> 'joinedFiscalYear')::integer, v_admitted_id,
      (v_row ->> 'isHonorary')::boolean, (v_row ->> 'newsletterOptIn')::boolean,
      -- The day the member gave the consent, not the day of the import.
      (v_row ->> 'consentOn')::date::timestamp at time zone 'Europe/Berlin'
    )
    returning id into v_member_id;

    insert into public.memberships (member_id, fiscal_year, amount_due, paid, paid_at)
    select v_member_id, y.value::integer, public.member_fee(v_member_id), true, now()
    from jsonb_array_elements_text(v_row -> 'paidFiscalYears') as y;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.import_members(jsonb) from public, anon, authenticated;
grant execute on function public.import_members(jsonb) to service_role;
