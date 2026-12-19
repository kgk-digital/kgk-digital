-- Card #60, part 4: news, static pages, board profiles, messages, and email log.

create table public.email_statuses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label_de text not null,
  label_fr text not null,
  label_en text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null
);

create trigger email_statuses_set_updated_at before update on public.email_statuses
  for each row execute function public.set_updated_at();

alter table public.email_statuses enable row level security;

insert into public.email_statuses (code, label_de, label_fr, label_en) values
  ('queued', 'In Warteschlange', 'En file d''attente', 'Queued'),
  ('sent', 'Gesendet', 'Envoyé', 'Sent'),
  ('failed', 'Fehlgeschlagen', 'Échoué', 'Failed');

-- News articles table.
create table public.news (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title_de text not null,
  title_fr text,
  title_en text,
  summary_de text,
  summary_fr text,
  summary_en text,
  content_de text not null,
  content_fr text,
  content_en text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null
);

-- Static / informational pages table.
create table public.pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title_de text not null,
  title_fr text,
  title_en text,
  content_de text not null,
  content_fr text,
  content_en text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null
);

-- Board profiles table.
create table public.board_profiles (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references public.members (id) on delete set null,
  role_title_de text not null,
  role_title_fr text,
  role_title_en text,
  bio_de text,
  bio_fr text,
  bio_en text,
  term_start date,
  term_end date,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  check (term_end is null or term_start is null or term_end >= term_start)
);

-- Internal messages table.
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_user_id uuid references auth.users (id) on delete set null,
  recipient_user_id uuid references auth.users (id) on delete set null,
  subject text,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null
);

-- Outgoing e-mails: what was sent to whom, never the text (no personal data in
-- a log without a reason, specs § 6).
create table public.email_log (
  id uuid primary key default gen_random_uuid(),
  -- Template of the e-mail, e.g. login-link or fee-reminder (specs § 7).
  template text not null,
  locale text not null check (locale in ('de', 'fr', 'en')),
  recipient_email text not null,
  recipient_user_id uuid references auth.users (id) on delete set null,
  -- Id given by the e-mail provider, to find the e-mail there.
  provider_id text,
  status_id uuid not null references public.email_statuses (id),
  error_message text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null
);

create index news_created_by_idx on public.news (created_by);
create index pages_created_by_idx on public.pages (created_by);

create index board_profiles_member_id_idx on public.board_profiles (member_id);
create index board_profiles_created_by_idx on public.board_profiles (created_by);

create index messages_sender_user_id_idx on public.messages (sender_user_id);
create index messages_recipient_user_id_idx on public.messages (recipient_user_id);
create index messages_created_by_idx on public.messages (created_by);

create index email_log_recipient_user_id_idx on public.email_log (recipient_user_id);
create index email_log_status_id_idx on public.email_log (status_id);
create index email_log_created_by_idx on public.email_log (created_by);

create trigger news_set_updated_at before update on public.news
  for each row execute function public.set_updated_at();
create trigger pages_set_updated_at before update on public.pages
  for each row execute function public.set_updated_at();
create trigger board_profiles_set_updated_at before update on public.board_profiles
  for each row execute function public.set_updated_at();
create trigger messages_set_updated_at before update on public.messages
  for each row execute function public.set_updated_at();
create trigger email_log_set_updated_at before update on public.email_log
  for each row execute function public.set_updated_at();

alter table public.news enable row level security;
alter table public.pages enable row level security;
alter table public.board_profiles enable row level security;
alter table public.messages enable row level security;
alter table public.email_log enable row level security;
