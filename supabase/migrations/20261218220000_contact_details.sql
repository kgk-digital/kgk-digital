-- Card #112: phone and address of members are readable by the chair, the
-- secretary and the treasurer only (client decision, 17.12.2026), and by the
-- member for their own record.
--
-- RLS works on whole rows, and the other board roles still need the rest of
-- the record. So the two columns are closed to every API user, and one
-- function gives them to those who may read them.

-- ---------------------------------------------------------------------------
-- members: every column stays readable (RLS still picks the rows), except
-- phone and address. `select *` on members is refused from now on: name the
-- columns. A column added by a later migration is closed until that migration
-- grants it: grant select (new_column) on public.members to authenticated;
-- Writing is not changed here (card #111).
-- ---------------------------------------------------------------------------
do $$
declare
  v_columns text;
begin
  select string_agg(quote_ident(attname), ', ' order by attnum) into v_columns
  from pg_catalog.pg_attribute
  where attrelid = 'public.members'::regclass
    and attnum > 0 and not attisdropped
    and attname not in ('phone', 'address');

  revoke select on public.members from anon, authenticated;
  execute format('grant select (%s) on public.members to anon, authenticated', v_columns);
end;
$$;

-- Contact details the caller may read: their own, or everyone's for the three
-- roles with the second factor. No error for the others, just no row.
-- security definer: reads the two columns the caller cannot read.
create or replace function public.member_contact_details()
returns table (member_id uuid, phone text, address text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.phone, m.address
  from public.members m
  where m.auth_user_id = (select auth.uid())
    or (select public.has_board_role(array['president', 'secretary', 'treasurer']));
$$;

revoke execute on function public.member_contact_details() from public, anon;
grant execute on function public.member_contact_details() to authenticated;

-- ---------------------------------------------------------------------------
-- audit_log: the entries of members hold the phone and the address before and
-- after each change, so they follow the same rule. Payments: as in card #62.
-- ---------------------------------------------------------------------------
drop policy audit_log_select on public.audit_log;
create policy audit_log_select on public.audit_log
  for select to authenticated using (
    case table_name
      when 'payments' then (select public.has_board_role(array['treasurer', 'president', 'auditor']))
      when 'members' then (select public.has_board_role(array['president', 'secretary', 'treasurer']))
      else (select public.has_board_access())
    end
  );
