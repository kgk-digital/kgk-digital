-- Card #60, part 2: assemblies, attendance (including proxies), and members foreign key.

create table public.assembly_types (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label_de text not null,
  label_fr text not null,
  label_en text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null
);

create table public.assembly_statuses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label_de text not null,
  label_fr text not null,
  label_en text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null
);

create table public.attendance_statuses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label_de text not null,
  label_fr text not null,
  label_en text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null
);

create trigger assembly_types_set_updated_at before update on public.assembly_types
  for each row execute function public.set_updated_at();
create trigger assembly_statuses_set_updated_at before update on public.assembly_statuses
  for each row execute function public.set_updated_at();
create trigger attendance_statuses_set_updated_at before update on public.attendance_statuses
  for each row execute function public.set_updated_at();

alter table public.assembly_types enable row level security;
alter table public.assembly_statuses enable row level security;
alter table public.attendance_statuses enable row level security;

insert into public.assembly_types (code, label_de, label_fr, label_en) values
  ('ordinary', 'Ordentliche Versammlung', 'Assemblée ordinaire', 'Ordinary assembly'),
  ('general', 'Generalversammlung', 'Assemblée générale', 'General assembly'),
  ('extraordinary', 'Außerordentliche Versammlung', 'Assemblée extraordinaire', 'Extraordinary assembly');

insert into public.assembly_statuses (code, label_de, label_fr, label_en) values
  ('scheduled', 'Geplant', 'Planifiée', 'Scheduled'),
  ('in_progress', 'Laufend', 'En cours', 'In progress'),
  ('closed', 'Abgeschlossen', 'Clôturée', 'Closed'),
  ('cancelled', 'Abgesagt', 'Annulée', 'Cancelled');

insert into public.attendance_statuses (code, label_de, label_fr, label_en) values
  ('present', 'Anwesend', 'Présent', 'Present'),
  ('excused', 'Entschuldigt', 'Excusé', 'Excused'),
  ('absent', 'Abwesend', 'Absent', 'Absent');

-- Assemblies table.
create table public.assemblies (
  id uuid primary key default gen_random_uuid(),
  type_id uuid not null references public.assembly_types (id),
  -- Named after its start year (see domain/rules): the right to vote is
  -- computed per fiscal year.
  fiscal_year integer not null,
  -- Board election or change of the statutes on the agenda: the quorum is 2/3
  -- instead of 1/3 (§ 6.1 g).
  is_election_or_statutes boolean not null default false,
  title_de text not null,
  title_fr text,
  title_en text,
  description_de text,
  description_fr text,
  description_en text,
  location text,
  agenda_de text not null,
  agenda_fr text,
  agenda_en text,
  held_at timestamptz not null,
  -- Null until the invitation is sent. At least 7 days before (§ 6.1 e,
  -- rule assembly.notice_days).
  invitation_sent_at timestamptz,
  status_id uuid not null references public.assembly_statuses (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null
);

create index assemblies_type_id_idx on public.assemblies (type_id);
create index assemblies_fiscal_year_idx on public.assemblies (fiscal_year);
create index assemblies_status_id_idx on public.assemblies (status_id);
create index assemblies_created_by_idx on public.assemblies (created_by);

create trigger assemblies_set_updated_at before update on public.assemblies
  for each row execute function public.set_updated_at();

alter table public.assemblies enable row level security;

-- Add the foreign key on members.admitted_at_assembly_id once assemblies exists (card #59 note).
alter table public.members
  add constraint members_admitted_at_assembly_id_fkey
  foreign key (admitted_at_assembly_id) references public.assemblies (id);

create index members_admitted_at_assembly_id_idx on public.members (admitted_at_assembly_id);

-- Attendance table: tracks member presence and proxy representation at an assembly.
create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  assembly_id uuid not null references public.assemblies (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  -- Member holding the proxy for member_id. Represented = not null: there is no
  -- "proxy" status, so both can never disagree. restrict: the votes of a past
  -- assembly must not change. The maximum of 2 proxies per holder (§ 6.1 d,
  -- rule assembly.max_proxies) is checked with the assemblies (card #90).
  proxy_member_id uuid references public.members (id) on delete restrict,
  status_id uuid not null references public.attendance_statuses (id),
  checked_in_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  unique (assembly_id, member_id),
  check (proxy_member_id is null or proxy_member_id <> member_id)
);

create index attendance_member_id_idx on public.attendance (member_id);
create index attendance_proxy_member_id_idx on public.attendance (proxy_member_id);
create index attendance_status_id_idx on public.attendance (status_id);
create index attendance_created_by_idx on public.attendance (created_by);

create trigger attendance_set_updated_at before update on public.attendance
  for each row execute function public.set_updated_at();

alter table public.attendance enable row level security;
