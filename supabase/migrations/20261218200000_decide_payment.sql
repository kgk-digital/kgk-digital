-- Card #87: the treasurer (chair as backup) confirms or rejects a declared
-- payment (specs § 8, step 5).
--
-- One function, so one transaction: a confirmed payment and the paid year
-- always change together. It runs with the rights of the caller: RLS and the
-- trigger memberships_guard_paid (card #62) apply, and the audit log records
-- who decided.

-- Returns 'confirmed' or 'rejected', or 'not_open' when there is no such open
-- declaration (already decided, e.g. in another tab).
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
    values (v_payment.member_id, v_payment.fiscal_year, v_payment.amount, true, now())
    on conflict (member_id, fiscal_year) do update
      set paid = true, paid_at = now()
      where not ms.paid;
  end if;

  return v_decision;
end;
$$;

revoke execute on function public.decide_payment(uuid, boolean) from public, anon;
grant execute on function public.decide_payment(uuid, boolean) to authenticated;
