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

-- Same policy as in card #92, with the group link: signed-in members only.
drop policy settings_select_members on public.settings;
create policy settings_select_members on public.settings
  for select to authenticated
  using (
    key in ('payment.paypal_me_url', 'payment.bank', 'payment.reference_template', 'member.whatsapp_url')
    and (select public.current_member_id()) is not null
  );
