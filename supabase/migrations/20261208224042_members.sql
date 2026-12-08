-- Card #59, part 2: members (personal data, protected by RLS).

create table public.members (
  id uuid primary key default gen_random_uuid(),
  -- Login account in Supabase Auth; null until the member signs in for the first time.
  auth_user_id uuid unique references auth.users (id) on delete set null,
  first_name text not null,
  last_name text not null,
  email text not null,
  phone text,
  -- Needed for the minimum age rule (rules.membership.min_age, statute § 3.1).
  birth_date date not null,
  address text not null,
  fee_category_id uuid not null references public.fee_categories (id),
  -- Fiscal year in which the membership started, named after its start year (see domain/rules).
  joined_fiscal_year integer not null,
  admission_status_id uuid not null references public.admission_statuses (id),
  -- Assembly that decided the admission. The foreign key to assemblies is added
  -- in a later migration, once the assemblies table exists (card #60).
  admitted_at_assembly_id uuid,
  is_honorary boolean not null default false,
  wants_mentor boolean not null default false,
  newsletter_opt_in boolean not null default false,
  -- GDPR consent given in the membership form: required.
  consent_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id)
);

-- One member per e-mail address, whatever the upper or lower case
-- (Anna@Example.de and anna@example.de are the same person).
create unique index members_email_unique on public.members (lower(email));

-- PostgreSQL does not index foreign keys automatically: these keep the joins fast.
create index members_fee_category_id_idx on public.members (fee_category_id);
create index members_admission_status_id_idx on public.members (admission_status_id);

create trigger members_set_updated_at before update on public.members
  for each row execute function public.set_updated_at();

-- Personal data: closed by default, policies come with card #62.
alter table public.members enable row level security;
