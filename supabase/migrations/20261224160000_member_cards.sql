-- Card #127: digital member card with a QR code (statute § 8 mentions member
-- cards). The QR code holds a link to /ausweis/<token>: anyone who scans it
-- sees only whether the membership is valid this fiscal year and the first
-- name. The token is random and the member can renew it (the old card is
-- then invalid).

-- ---------------------------------------------------------------------------
-- 1. Tokens
-- ---------------------------------------------------------------------------
-- Own table, closed: nobody reads or writes it except the functions below.
create table public.member_cards (
  member_id uuid primary key references public.members (id) on delete cascade,
  token text not null unique check (token ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);
alter table public.member_cards enable row level security;
revoke all on public.member_cards from anon, authenticated;

-- 244 random bits: two version 4 UUIDs without dashes.
create or replace function public.new_card_token()
returns text
language sql
volatile
set search_path = ''
as $$
  select replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
$$;
revoke execute on function public.new_card_token() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. The member's own card
-- ---------------------------------------------------------------------------
-- Only active and honorary members get a card. Answer: {"status": ...} only,
-- or the card with token, names, fiscal year and a short member number.
create or replace function public.my_member_card(p_renew boolean default false)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_member_id uuid := public.current_member_id();
  v_year integer := public.current_fiscal_year();
  v_status text;
  v_token text;
  v_member record;
begin
  if v_member_id is null then
    return null;
  end if;

  select ms.status into v_status from public.member_statuses(v_year) ms where ms.member_id = v_member_id;
  if v_status is null or v_status not in ('active', 'honorary') then
    return jsonb_build_object('status', v_status);
  end if;

  if p_renew then
    delete from public.member_cards where member_id = v_member_id;
  end if;
  insert into public.member_cards (member_id, token) values (v_member_id, public.new_card_token())
  on conflict (member_id) do nothing;
  select token into v_token from public.member_cards where member_id = v_member_id;

  select first_name, last_name into v_member from public.members where id = v_member_id;
  return jsonb_build_object(
    'status', v_status,
    'token', v_token,
    'firstName', v_member.first_name,
    'lastName', v_member.last_name,
    'fiscalYear', v_year,
    -- Shown on the card: the first characters of the member id.
    'memberNumber', upper(left(v_member_id::text, 8))
  );
end;
$$;
revoke execute on function public.my_member_card(boolean) from public, anon;
grant execute on function public.my_member_card(boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Checking a card (page /ausweis/<token>, also for visitors)
-- ---------------------------------------------------------------------------
-- Only "valid this fiscal year" and the first name: data minimisation.
create or replace function public.check_member_card(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_year integer := public.current_fiscal_year();
  v_found record;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('valid', false);
  end if;

  select m.first_name, ms.status into v_found
  from public.member_cards c
  join public.members m on m.id = c.member_id
  join public.member_statuses(v_year) ms on ms.member_id = m.id
  where c.token = p_token;

  if not found or v_found.status not in ('active', 'honorary') then
    return jsonb_build_object('valid', false);
  end if;
  return jsonb_build_object('valid', true, 'firstName', v_found.first_name, 'fiscalYear', v_year);
end;
$$;
revoke execute on function public.check_member_card(text) from public;
grant execute on function public.check_member_card(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Erasure of a member
-- ---------------------------------------------------------------------------
-- Erasure on request (card #124): the card goes with the member data. It is
-- invalid anyway once the person is no member, but the token would stay.
-- A trigger on the marker of anonymise_member(), so each feature cleans its
-- own data and the function itself stays as it is.
create or replace function public.erase_member_card()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.member_cards where member_id = new.id;
  return null;
end;
$$;
revoke execute on function public.erase_member_card() from public, anon, authenticated;

create trigger members_erase_card
  after update of anonymised_at on public.members
  for each row
  when (old.anonymised_at is null and new.anonymised_at is not null)
  execute function public.erase_member_card();
