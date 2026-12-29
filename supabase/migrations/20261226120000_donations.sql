-- Card #132, first part: a public page "Spenden" (statute § 8: the association
-- is also financed by donations). No donation receipts yet: whether KGK e.V.
-- may issue them (Freistellungsbescheid) is an open question for the board.
--
-- The payment details are for members only (settings_select_members). The
-- treasurer or the chair decides what the donation page shows: the PayPal.Me
-- address, the bank details, both or none. Off until they say so.

insert into public.settings (key, value)
values ('payment.donations', '{"paypal": false, "bank": false}')
on conflict (key) do nothing;

-- Signed-in users read the switch (the settings page of the board); changing
-- it falls under settings_update ('payment.%': treasurer, chair as backup).
create policy settings_select_donations on public.settings
  for select to authenticated
  using (key = 'payment.donations');

-- What the donation page may show, for every visitor: only what the switch
-- allows, and nothing when the details are not set.
create or replace function public.donation_details()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with s as (
    select
      coalesce((select value from public.settings where key = 'payment.donations'), '{}'::jsonb) as switch,
      (select value from public.settings where key = 'payment.paypal_me_url') as paypal,
      (select value from public.settings where key = 'payment.bank') as bank
  )
  select jsonb_build_object(
    'paypalMeUrl', case when (s.switch ->> 'paypal')::boolean and s.paypal #>> '{}' <> '' then s.paypal #>> '{}' end,
    'bank', case when (s.switch ->> 'bank')::boolean and jsonb_typeof(s.bank) = 'object' then s.bank end
  )
  from s;
$$;
revoke execute on function public.donation_details() from public;
grant execute on function public.donation_details() to anon, authenticated;
