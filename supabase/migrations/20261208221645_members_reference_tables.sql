-- Card #59, part 1: shared helper and reference tables for members and payments.

-- Shared helper: keeps updated_at current on every UPDATE.
-- Used by every table of the project (also by card #60): create it only here.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Reference tables (specs § 5): lists of values live in tables, with their
-- translations, never as strings in the code.

create table public.admission_statuses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label_de text not null,
  label_fr text not null,
  label_en text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id)
);

create table public.fee_categories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label_de text not null,
  label_fr text not null,
  label_en text not null,
  -- Key of the amount in the settings table (card #61), e.g. fee.student.
  setting_key text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id)
);

create table public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label_de text not null,
  label_fr text not null,
  label_en text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id)
);

create table public.payment_states (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label_de text not null,
  label_fr text not null,
  label_en text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id)
);

-- Keep updated_at current.
create trigger admission_statuses_set_updated_at before update on public.admission_statuses
  for each row execute function public.set_updated_at();
create trigger fee_categories_set_updated_at before update on public.fee_categories
  for each row execute function public.set_updated_at();
create trigger payment_methods_set_updated_at before update on public.payment_methods
  for each row execute function public.set_updated_at();
create trigger payment_states_set_updated_at before update on public.payment_states
  for each row execute function public.set_updated_at();

-- Row Level Security on from the start: without any policy, nobody can read or
-- write through the API. The policies come with card #62.
alter table public.admission_statuses enable row level security;
alter table public.fee_categories enable row level security;
alter table public.payment_methods enable row level security;
alter table public.payment_states enable row level security;

-- Reference data: the same in every environment, so it belongs in the
-- migration (demo data goes to supabase/seed).
insert into public.admission_statuses (code, label_de, label_fr, label_en) values
  ('pending', 'Antrag offen', 'Demande en attente', 'Application pending'),
  ('admitted', 'Aufgenommen', 'Admis', 'Admitted'),
  ('rejected', 'Abgelehnt', 'Refusé', 'Rejected');

insert into public.fee_categories (code, label_de, label_fr, label_en, setting_key) values
  ('student', 'Studierende und Auszubildende', 'Étudiants et apprentis', 'Students and apprentices', 'fee.student'),
  ('worker', 'Berufstätige', 'Actifs', 'Employed', 'fee.worker');

insert into public.payment_methods (code, label_de, label_fr, label_en) values
  ('paypal', 'PayPal', 'PayPal', 'PayPal'),
  ('bank_transfer', 'Überweisung', 'Virement', 'Bank transfer');

insert into public.payment_states (code, label_de, label_fr, label_en) values
  ('declared', 'Gemeldet', 'Déclaré', 'Declared'),
  ('confirmed', 'Bestätigt', 'Confirmé', 'Confirmed'),
  ('rejected', 'Abgelehnt', 'Rejeté', 'Rejected');
