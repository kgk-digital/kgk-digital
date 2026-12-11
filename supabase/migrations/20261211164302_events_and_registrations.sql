-- Card #60, part 1: reference tables and tables for events and registrations.

-- Reference tables (specs § 5): lists of values live in tables, with their
-- translations, never as strings in the code.

create table public.event_statuses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label_de text not null,
  label_fr text not null,
  label_en text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id)
);

create table public.registration_statuses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label_de text not null,
  label_fr text not null,
  label_en text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id)
);

create trigger event_statuses_set_updated_at before update on public.event_statuses
  for each row execute function public.set_updated_at();
create trigger registration_statuses_set_updated_at before update on public.registration_statuses
  for each row execute function public.set_updated_at();

alter table public.event_statuses enable row level security;
alter table public.registration_statuses enable row level security;

insert into public.event_statuses (code, label_de, label_fr, label_en) values
  ('draft', 'Entwurf', 'Brouillon', 'Draft'),
  ('published', 'Veröffentlicht', 'Publié', 'Published'),
  ('cancelled', 'Abgesagt', 'Annulé', 'Cancelled'),
  ('completed', 'Abgeschlossen', 'Terminé', 'Completed');

insert into public.registration_statuses (code, label_de, label_fr, label_en) values
  ('pending', 'Ausstehend', 'En attente', 'Pending'),
  ('confirmed', 'Bestätigt', 'Confirmée', 'Confirmed'),
  ('waitlisted', 'Warteliste', 'Liste d''attente', 'Waitlisted'),
  ('cancelled', 'Storniert', 'Annulée', 'Cancelled');

-- Events table: German title is mandatory; French and English translations are optional.
create table public.events (
  id uuid primary key default gen_random_uuid(),
  title_de text not null,
  title_fr text,
  title_en text,
  description_de text,
  description_fr text,
  description_en text,
  location text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  capacity integer check (capacity is null or capacity > 0),
  status_id uuid not null references public.event_statuses (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id),
  check (ends_at is null or ends_at >= starts_at)
);

-- Registrations table: links an event to a member and/or an authenticated user.
create table public.registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  member_id uuid references public.members (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  status_id uuid not null references public.registration_statuses (id),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id)
);

create index events_status_id_idx on public.events (status_id);
create index events_created_by_idx on public.events (created_by);

create index registrations_event_id_idx on public.registrations (event_id);
create index registrations_member_id_idx on public.registrations (member_id);
create index registrations_user_id_idx on public.registrations (user_id);
create index registrations_status_id_idx on public.registrations (status_id);
create index registrations_created_by_idx on public.registrations (created_by);

create trigger events_set_updated_at before update on public.events
  for each row execute function public.set_updated_at();
create trigger registrations_set_updated_at before update on public.registrations
  for each row execute function public.set_updated_at();

alter table public.events enable row level security;
alter table public.registrations enable row level security;