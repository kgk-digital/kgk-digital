-- Card #104: data given by the client (Armand Sigahnou, 24.12.2026).

-- ---------------------------------------------------------------------------
-- 1. Contact, address, e-mails of the board
-- ---------------------------------------------------------------------------
-- Only where the board has not changed them yet.
update public.settings set value = '"contact@kgk-ev.com"'
where key = 'site.contact_email' and value = 'null'::jsonb;

update public.settings
set value = value || '{"address": ["c/o Armand Sigahnou", "Triftstr. 82", "67663 Kaiserslautern"]}'::jsonb
where key = 'association.legal' and value -> 'address' = 'null'::jsonb;

-- Membership applications go to their own mailbox; contact messages stay on
-- site.contact_email. Only the server reads them (no policy).
insert into public.settings (key, value) values ('site.admission_email', '"admission@kgk-ev.com"')
on conflict (key) do nothing;

-- Due date of the fees, decided by the board on 20.12.2026.
update public.settings set value = '"2027-02-28"'
where key = 'fee.due_date' and value = 'null'::jsonb;

-- ---------------------------------------------------------------------------
-- 2. WhatsApp group of the members
-- ---------------------------------------------------------------------------
-- Shown in the member area only, never on the public site (client decision).
-- Empty until the board gives the invitation link.
insert into public.settings (key, value) values ('member.whatsapp_url', 'null')
on conflict (key) do nothing;

-- Members only: active, dormant or honorary in the current fiscal year, as for
-- the member directory. A pending applicant can sign in and an excluded person
-- keeps a record, so a row in members is not enough.
create or replace function public.is_current_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.member_statuses(public.current_fiscal_year()) ms
    where ms.member_id = public.current_member_id() and ms.status in ('active', 'dormant', 'honorary')
  );
$$;

revoke execute on function public.is_current_member() from public, anon;
grant execute on function public.is_current_member() to authenticated;

create policy settings_select_whatsapp on public.settings
  for select to authenticated
  using (key = 'member.whatsapp_url' and (select public.is_current_member()));
