-- Card #66: who is on the board, needed for the required 2FA (specs § 6).
-- Only the tables and one helper function. The access rules (RLS policies)
-- and the audit trigger come with card #62.

create table public.board_role_types (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label_de text not null,
  label_fr text not null,
  label_en text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null
);

-- One row per mandate. The specs call the dates "from" / "to": both are SQL
-- keywords, so they are named starts_on / ends_on here.
create table public.board_roles (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  role_id uuid not null references public.board_role_types (id),
  starts_on date not null,
  -- Null while the mandate is running.
  ends_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  constraint board_roles_dates_check check (ends_on is null or ends_on >= starts_on)
);

create index board_roles_member_id_idx on public.board_roles (member_id);
create index board_roles_role_id_idx on public.board_roles (role_id);

create trigger board_role_types_set_updated_at before update on public.board_role_types
  for each row execute function public.set_updated_at();
create trigger board_roles_set_updated_at before update on public.board_roles
  for each row execute function public.set_updated_at();

-- RLS on from the start: without any policy, nobody reads or writes through the API.
alter table public.board_role_types enable row level security;
alter table public.board_roles enable row level security;

-- True when the signed-in user has a board role today.
-- security definer: it reads members and board_roles even though the user
-- cannot read them through RLS; it only ever answers about the caller.
-- Card #62 can reuse it in its policies.
create or replace function public.is_board_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.board_roles br
    join public.members m on m.id = br.member_id
    where m.auth_user_id = (select auth.uid())
      and br.starts_on <= current_date
      and (br.ends_on is null or br.ends_on >= current_date)
  );
$$;

revoke execute on function public.is_board_member() from public, anon;
grant execute on function public.is_board_member() to authenticated;

-- Reference data (specs § 5): the same in every environment.
insert into public.board_role_types (code, label_de, label_fr, label_en) values
  ('president', 'Vorsitz', 'Présidence', 'Chair'),
  ('vice', 'Stellvertretender Vorsitz', 'Vice-présidence', 'Vice chair'),
  ('secretary', 'Schriftführung', 'Secrétariat', 'Secretary'),
  ('treasurer', 'Kassenwart', 'Trésorerie', 'Treasurer'),
  ('auditor', 'Kassenprüfung', 'Commissariat aux comptes', 'Auditor'),
  ('culture', 'Kultur', 'Culture', 'Culture'),
  ('sport', 'Sport', 'Sport', 'Sport'),
  ('advisor', 'Beratung', 'Conseil', 'Advisor');
