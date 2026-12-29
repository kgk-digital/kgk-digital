-- Card #128: directory of the members, opt-in (from Armand's demo, #120).
-- Nobody is listed without saying yes; each member chooses what others see,
-- and can leave the directory at any time (GDPR Art. 6 (1) a, Art. 7 (3)).
-- The board register stays separate.

-- ---------------------------------------------------------------------------
-- 1. Entries
-- ---------------------------------------------------------------------------
-- A row exists only with the member's consent; deleting it withdraws it.
create table public.member_directory_entries (
  member_id uuid primary key references public.members (id) on delete cascade,
  city text check (length(city) <= 80),
  occupation text check (length(occupation) <= 120),
  can_help_with text check (length(can_help_with) <= 300),
  show_email boolean not null default false,
  show_phone boolean not null default false,
  consent_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger member_directory_entries_set_updated_at before update on public.member_directory_entries
  for each row execute function public.set_updated_at();

-- Each member reads and writes only their own entry. The list of the others
-- comes from member_directory() below, never from the table.
alter table public.member_directory_entries enable row level security;
create policy member_directory_own_select on public.member_directory_entries
  for select to authenticated using (member_id = (select public.current_member_id()));
create policy member_directory_own_insert on public.member_directory_entries
  for insert to authenticated with check (member_id = (select public.current_member_id()));
create policy member_directory_own_update on public.member_directory_entries
  for update to authenticated
  using (member_id = (select public.current_member_id()))
  with check (member_id = (select public.current_member_id()));
create policy member_directory_own_delete on public.member_directory_entries
  for delete to authenticated using (member_id = (select public.current_member_id()));

-- ---------------------------------------------------------------------------
-- 2. The directory
-- ---------------------------------------------------------------------------
-- For members (active, dormant, honorary) only, and listing only members in
-- the same statuses: an applicant or an excluded person neither sees the list
-- nor appears in it. E-mail and phone only when the person chose so.
create or replace function public.member_directory()
returns table (
  member_id uuid,
  first_name text,
  last_name text,
  city text,
  occupation text,
  can_help_with text,
  email text,
  phone text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_year integer := public.current_fiscal_year();
begin
  if not exists (
    select 1 from public.member_statuses(v_year) ms
    where ms.member_id = public.current_member_id() and ms.status in ('active', 'dormant', 'honorary')
  ) then
    return;
  end if;

  return query
  select m.id, m.first_name, m.last_name, e.city, e.occupation, e.can_help_with,
    case when e.show_email then m.email end,
    case when e.show_phone then m.phone end
  from public.member_directory_entries e
  join public.members m on m.id = e.member_id
  join public.member_statuses(v_year) ms on ms.member_id = m.id
  where ms.status in ('active', 'dormant', 'honorary')
  order by m.last_name, m.first_name;
end;
$$;
revoke execute on function public.member_directory() from public, anon;
grant execute on function public.member_directory() to authenticated;

-- ---------------------------------------------------------------------------
-- Erasure of a member
-- ---------------------------------------------------------------------------
-- Erasure on request (card #124): the entry holds free text about the person
-- and is kept only with consent, so it goes with the member data.
-- A trigger on the marker of anonymise_member(), so each feature cleans its
-- own data and the function itself stays as it is.
create or replace function public.erase_directory_entry()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.member_directory_entries where member_id = new.id;
  return null;
end;
$$;
revoke execute on function public.erase_directory_entry() from public, anon, authenticated;

create trigger members_erase_directory_entry
  after update of anonymised_at on public.members
  for each row
  when (old.anonymised_at is null and new.anonymised_at is not null)
  execute function public.erase_directory_entry();
