-- Card #114: one row per CSV export of the member register (GDPR, art. 5 (2):
-- the association can show who took personal data out of the platform).

create table public.member_exports (
  id uuid primary key default gen_random_uuid(),
  -- Login account of the board member. No foreign key: the entry stays when
  -- the account is deleted, like in audit_log.
  exported_by uuid not null,
  exported_at timestamptz not null default now(),
  -- Status filter of the page: all, active, dormant...
  status_filter text not null,
  -- True when the file had phone and address.
  with_contacts boolean not null
);

create index member_exports_exported_at_idx on public.member_exports (exported_at desc);

alter table public.member_exports enable row level security;

-- Chair and secretary read it (card #114). Nobody writes through the API: only
-- log_member_export() below. Kept 3 years like audit_log (client, 17.12.2026);
-- the deletion of old entries comes with the one of audit_log.
create policy member_exports_select on public.member_exports
  for select to authenticated
  using ((select public.has_board_role(array['president', 'secretary'])));

revoke insert, update, delete, truncate on public.member_exports from anon, authenticated;

-- Called by the server with the session of the board member, before it sends
-- the file: the entry names the person who is really signed in.
-- security definer: writes to member_exports, which the caller cannot write to.
create or replace function public.log_member_export(p_status_filter text, p_with_contacts boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_board_access() then
    raise exception 'Only the board exports the register' using errcode = '42501';
  end if;
  insert into public.member_exports (exported_by, status_filter, with_contacts)
  values ((select auth.uid()), left(p_status_filter, 20), p_with_contacts);
end;
$$;

revoke execute on function public.log_member_export(text, boolean) from public, anon;
grant execute on function public.log_member_export(text, boolean) to authenticated;
