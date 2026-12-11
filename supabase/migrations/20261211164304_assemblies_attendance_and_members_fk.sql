-- Card #60, part 2: assemblies, attendance (including proxies), and members foreign key.

create table public.assembly_statuses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label_de text not null,
  label_fr text not null,
  label_en text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id)
);

create table public.attendance_statuses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label_de text not null,
  label_fr text not null,
  label_en text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id)
);

create trigger assembly_statuses_set_updated_at before update on public.assembly_statuses
  for each row execute function public.set_updated_at();
create trigger attendance_statuses_set_updated_at before update on public.attendance_statuses
  for each row execute function public.set_updated_at();

alter table public.assembly_statuses enable row level security;
alter table public.attendance_statuses enable row level security;

insert into public.assembly_statuses (code, label_de, label_fr, label_en) values
  ('scheduled', 'Geplant', 'Planifiée', 'Scheduled'),
  ('in_progress', 'Laufend', 'En cours', 'In progress'),
  ('closed', 'Abgeschlossen', 'Clôturée', 'Closed'),
  ('cancelled', 'Abgesagt', 'Annulée', 'Cancelled');

insert into public.attendance_statuses (code, label_de, label_fr, label_en) values
  ('present', 'Anwesend', 'Présent', 'Present'),
  ('excused', 'Entschuldigt', 'Excusé', 'Excused'),
  ('absent', 'Abwesend', 'Absent', 'Absent'),
  ('proxy', 'Vollmacht', 'Procuration', 'Proxy');

-- Assemblies table.
create table public.assemblies (
  id uuid primary key default gen_random_uuid(),
  title_de text not null,
  title_fr text,
  title_en text,
  description_de text,
  description_fr text,
  description_en text,
  location text,
  held_at timestamptz not null,
  status_id uuid not null references public.assembly_statuses (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id)
);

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
  -- Member holding the proxy for member_id, when represented by proxy.
  proxy_member_id uuid references public.members (id) on delete set null,
  status_id uuid not null references public.attendance_statuses (id),
  checked_in_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id),
  unique (assembly_id, member_id),
  check (proxy_member_id is null or proxy_member_id <> member_id)
);

create index attendance_assembly_id_idx on public.attendance (assembly_id);
create index attendance_member_id_idx on public.attendance (member_id);
create index attendance_proxy_member_id_idx on public.attendance (proxy_member_id);
create index attendance_status_id_idx on public.attendance (status_id);
create index attendance_created_by_idx on public.attendance (created_by);

create trigger attendance_set_updated_at before update on public.attendance
  for each row execute function public.set_updated_at();

alter table public.attendance enable row level security;