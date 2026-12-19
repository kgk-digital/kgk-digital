-- Card #92: who reads and changes the settings of card #61 (specs § 2.2).

-- The page checks the rest (IBAN, PayPal address). A wrong amount would reach
-- every member, so the database refuses it as well.
alter table public.settings add constraint settings_fee_is_positive check (
  case
    when key not in ('fee.student', 'fee.worker') then true
    when jsonb_typeof(value -> 'amount') is distinct from 'number' then false
    else (value ->> 'amount')::numeric > 0
  end
);

-- Who changed it last: from the session, never from the request.
create or replace function public.settings_set_updated_by()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_by := coalesce((select auth.uid()), new.updated_by);
  return new;
end;
$$;

create trigger settings_set_updated_by before update on public.settings
  for each row execute function public.settings_set_updated_by();

-- Same as in card #61, but security definer: nobody may write to
-- settings_history directly, so a change by the treasurer would fail.
create or replace function public.log_setting_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.settings_history (setting_id, old_value, new_value, changed_by)
  values (new.id, old.value, new.value, coalesce((select auth.uid()), new.updated_by));
  return new;
end;
$$;

revoke execute on function public.log_setting_change() from public, anon, authenticated;

-- The public website shows the fees. Everything else is for signed-in members.
create policy settings_select_public on public.settings
  for select to anon, authenticated
  using (key in ('fee.student', 'fee.worker', 'fee.due_date'));
create policy settings_select_members on public.settings
  for select to authenticated
  using ((select public.current_member_id()) is not null);

-- Fees, PayPal and reference: treasurer. Bank details: treasurer or chair
-- (specs § 2.2). The other settings have no page yet, so nobody changes them
-- here. No insert or delete: keys come with migrations.
create policy settings_update on public.settings
  for update to authenticated
  using (
    case
      when key = 'payment.bank' then (select public.has_board_role(array['treasurer', 'president']))
      when key like 'fee.%' or key like 'payment.%' then (select public.has_board_role(array['treasurer']))
      else false
    end
  )
  with check (
    case
      when key = 'payment.bank' then (select public.has_board_role(array['treasurer', 'president']))
      when key like 'fee.%' or key like 'payment.%' then (select public.has_board_role(array['treasurer']))
      else false
    end
  );

create policy settings_history_select on public.settings_history
  for select to authenticated
  using ((select public.has_board_access()));

-- Saves several settings together: all of them or none. Runs with the rights
-- of the caller, so the policy above decides.
create or replace function public.save_settings(p_values jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  entry record;
begin
  for entry in select e.key, e.value from jsonb_each(p_values) e loop
    update public.settings s set value = entry.value where s.key = entry.key;
    if not found then
      raise exception 'Setting % cannot be changed', entry.key using errcode = '42501';
    end if;
  end loop;
end;
$$;

revoke execute on function public.save_settings(jsonb) from public, anon;
grant execute on function public.save_settings(jsonb) to authenticated;
