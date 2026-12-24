-- Card #126: questions and answers (FAQ), written by the board, public.

-- ---------------------------------------------------------------------------
-- 1. Topics
-- ---------------------------------------------------------------------------
-- A reference table, like the other lists of values: the order of the page.
create table public.faq_topics (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  position integer not null
);
alter table public.faq_topics enable row level security;
create policy faq_topics_select on public.faq_topics for select to anon, authenticated using (true);

insert into public.faq_topics (code, position) values
  ('membership', 1), ('fees', 2), ('activities', 3), ('newcomers', 4), ('other', 5);

-- ---------------------------------------------------------------------------
-- 2. Questions
-- ---------------------------------------------------------------------------
-- German required; French and English show the German text when empty.
create table public.faq_entries (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.faq_topics (id),
  question_de text not null check (length(question_de) between 1 and 300),
  question_fr text check (length(question_fr) <= 300),
  question_en text check (length(question_en) <= 300),
  answer_de text not null check (length(answer_de) between 1 and 4000),
  answer_fr text check (length(answer_fr) <= 4000),
  answer_en text check (length(answer_en) <= 4000),
  -- Order inside the topic, smallest first.
  position integer not null default 100 check (position between 0 and 9999),
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);
create index faq_entries_topic_id_idx on public.faq_entries (topic_id);

create trigger faq_entries_set_updated_at before update on public.faq_entries
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Rights
-- ---------------------------------------------------------------------------
-- Everybody reads the published questions. The chair and the secretary general
-- (who writes the news, PRD § 3) write them, with the second factor.
alter table public.faq_entries enable row level security;

-- Two policies: visitors may not call has_board_role().
create policy faq_entries_select_public on public.faq_entries
  for select to anon, authenticated
  using (published);

create policy faq_entries_select_editors on public.faq_entries
  for select to authenticated
  using ((select public.has_board_role(array['president', 'secretary'])));

create policy faq_entries_insert on public.faq_entries
  for insert to authenticated
  with check ((select public.has_board_role(array['president', 'secretary'])));

create policy faq_entries_update on public.faq_entries
  for update to authenticated
  using ((select public.has_board_role(array['president', 'secretary'])))
  with check ((select public.has_board_role(array['president', 'secretary'])));

create policy faq_entries_delete on public.faq_entries
  for delete to authenticated
  using ((select public.has_board_role(array['president', 'secretary'])));
