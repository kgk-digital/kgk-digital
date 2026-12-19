-- Card #61, part 1: statute rules with their history (specs § 3).
-- A rule never changes in place: a statute change adds a new row with a new
-- effective_from date, so past computations stay correct.

create table public.rules (
  id uuid primary key default gen_random_uuid(),
  key text not null,
  -- Ratios (quorum, attendance, majorities) are stored as a fraction to avoid
  -- rounding errors; every other rule has a JSON value.
  numerator integer,
  denominator integer,
  value jsonb,
  -- Article of the statutes the rule comes from, shown to the board.
  source_article text not null,
  effective_from date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- on delete set null: deleting a login account keeps the rule.
  created_by uuid references auth.users (id) on delete set null,
  -- One value per rule and date.
  constraint rules_key_effective_from_unique unique (key, effective_from),
  -- A fraction has both parts, and a positive denominator.
  constraint rules_fraction_complete check ((numerator is null) = (denominator is null)),
  constraint rules_denominator_positive check (denominator is null or denominator > 0),
  -- Exactly one form: either a fraction or a value.
  constraint rules_one_form check ((numerator is not null) <> (value is not null))
);

create trigger rules_set_updated_at before update on public.rules
  for each row execute function public.set_updated_at();

-- Closed by default: no policy yet, only the server (secret key) reads it.
alter table public.rules enable row level security;

-- Initial values (specs § 3), effective from the statutes of 11.09.2019.
-- vote.majority_statutes and the client decisions are in the next insert.
insert into public.rules (key, numerator, denominator, value, source_article, effective_from) values
  ('fiscal_year_start_month', null, null, '10', '§ 1.4', '2019-09-11'),
  ('membership.min_age', null, null, '17', '§ 3.1', '2019-09-11'),
  ('membership.guardian_until_age', null, null, '18', '§ 3.1', '2019-09-11'),
  ('membership.dormant_years_to_exclusion', null, null, '2', '§ 4 (1)', '2019-09-11'),
  ('membership.exit_notice_months', null, null, '1', '§ 4 (4)', '2019-09-11'),
  ('vote.min_attendance_ratio', 1, 2, null, '§ 4 6.1 f, § 9', '2019-09-11'),
  ('vote.majority_dissolution', 9, 10, null, '§ 6.1 h', '2019-09-11'),
  ('assembly.notice_days', null, null, '7', '§ 6.1 e', '2019-09-11'),
  ('assembly.agenda_request_days_before', null, null, '1', '§ 6.1 e', '2019-09-11'),
  ('assembly.quorum_ordinary', 1, 3, null, '§ 6.1 g', '2019-09-11'),
  ('assembly.quorum_election', 2, 3, null, '§ 6.1 g', '2019-09-11'),
  ('assembly.retry_within_days', null, null, '14', '§ 6.1 g', '2019-09-11'),
  ('assembly.max_proxies', null, null, '2', '§ 6.1 d', '2019-09-11'),
  ('board.notice_days', null, null, '3', '§ 6.2 c', '2019-09-11'),
  ('board.quorum', null, null, '4', '§ 6.2 d', '2019-09-11');

-- Decisions of the chair (Trello #53, 17 and 18.12.2026), valid until the
-- members' assembly settles them.
insert into public.rules (key, numerator, denominator, value, source_article, effective_from) values
  -- § 6.1 h says 3/4 of the valid votes, § 12 says 2/3: the stricter rule applies.
  ('vote.majority_statutes', 3, 4, null, '§ 6.1 h (§ 12 says 2/3, stricter rule applies)', '2019-09-11'),
  -- Members present to change the statute or elect the board.
  ('assembly.quorum_statutes', 2, 3, null, '§ 6.1 g', '2019-09-11'),
  -- Minimum age 18 instead of 17: a NEW row, so the 17 of § 3.1 stays in the history.
  ('membership.min_age', null, null, '18', 'Chair decision 18.12.2026 (§ 3.1 says 17)', '2026-12-18');