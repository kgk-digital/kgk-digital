-- Card #60, part 3: versioned statute articles and assembly agenda proposals.

create table public.proposal_statuses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label_de text not null,
  label_fr text not null,
  label_en text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null
);

create trigger proposal_statuses_set_updated_at before update on public.proposal_statuses
  for each row execute function public.set_updated_at();

alter table public.proposal_statuses enable row level security;

insert into public.proposal_statuses (code, label_de, label_fr, label_en) values
  ('submitted', 'Eingereicht', 'Soumise', 'Submitted'),
  ('accepted', 'Angenommen', 'Acceptée', 'Accepted'),
  ('rejected', 'Abgelehnt', 'Rejetée', 'Rejected'),
  ('deferred', 'Vertagt', 'Reportée', 'Deferred');

-- Versioned statute articles table.
create table public.statute_articles (
  id uuid primary key default gen_random_uuid(),
  article_number text not null,
  -- article_number is a text ("10" sorts before "2"): this gives the order.
  sort_order integer not null,
  version integer not null default 1 check (version > 0),
  is_current boolean not null default false,
  title_de text not null,
  title_fr text,
  title_en text,
  -- Only the German text is official. The summaries help the readers.
  body_de text not null,
  summary_de text,
  summary_fr text,
  summary_en text,
  effective_from date,
  superseded_by_id uuid references public.statute_articles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  unique (article_number, version)
);

-- Agenda proposals table: motions or statute amendments proposed for an assembly.
create table public.agenda_proposals (
  id uuid primary key default gen_random_uuid(),
  assembly_id uuid not null references public.assemblies (id) on delete cascade,
  proposed_by_member_id uuid references public.members (id) on delete set null,
  statute_article_id uuid references public.statute_articles (id) on delete set null,
  status_id uuid not null references public.proposal_statuses (id),
  title_de text not null,
  title_fr text,
  title_en text,
  description_de text,
  description_fr text,
  description_en text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null
);

-- One current version per article.
create unique index statute_articles_one_current on public.statute_articles (article_number)
  where is_current;

create index statute_articles_superseded_by_id_idx on public.statute_articles (superseded_by_id);
create index statute_articles_created_by_idx on public.statute_articles (created_by);

create index agenda_proposals_assembly_id_idx on public.agenda_proposals (assembly_id);
create index agenda_proposals_proposed_by_member_id_idx on public.agenda_proposals (proposed_by_member_id);
create index agenda_proposals_statute_article_id_idx on public.agenda_proposals (statute_article_id);
create index agenda_proposals_status_id_idx on public.agenda_proposals (status_id);
create index agenda_proposals_created_by_idx on public.agenda_proposals (created_by);

create trigger statute_articles_set_updated_at before update on public.statute_articles
  for each row execute function public.set_updated_at();
create trigger agenda_proposals_set_updated_at before update on public.agenda_proposals
  for each row execute function public.set_updated_at();

alter table public.statute_articles enable row level security;
alter table public.agenda_proposals enable row level security;
