-- Card #73: the statute of 11.09.2019 is in statute_articles and every visitor
-- reads the current version. Run with: npm run db:test. Rolled back at the end.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(8);

select is((select count(*) from public.statute_articles where is_current and effective_from = '2019-09-11'), 13::bigint,
  'preamble and §§ 1 to 12 are loaded');
select results_eq(
  $$select article_number from public.statute_articles where is_current order by sort_order$$,
  $$values ('Präambel'), ('1'), ('2'), ('3'), ('4'), ('5'), ('6'), ('7'), ('8'), ('9'), ('10'), ('11'), ('12')$$,
  'in the order of the statute');
select ok((select bool_and(title_de like '§ ' || article_number || ' %') from public.statute_articles
  where is_current and article_number <> 'Präambel'), 'each title starts with its paragraph');
select ok((select bool_and(summary_de <> '' and summary_fr <> '' and summary_en <> '' and body_de <> '')
  from public.statute_articles where is_current), 'every article has its text and three summaries');
-- Word for word, without corrections (team decision, 20.12.2026).
select ok((select body_de like '%bis zum 31 September%' from public.statute_articles where article_number = '1' and is_current),
  'the text is the official one, also where it is wrong');

set local role anon;
select is((select count(*) from public.statute_articles), 13::bigint, 'a visitor reads the current statute');
-- Row Level Security without a write policy: no error, no row changed.
select is_empty($$update public.statute_articles set body_de = 'x' where article_number = '1' returning id$$,
  'nobody changes it through the API');

reset role;
-- A new version, once the general assembly decided it.
update public.statute_articles set is_current = false where article_number = '5';
insert into public.statute_articles (article_number, sort_order, version, is_current, title_de, body_de, effective_from)
values ('5', 5, 2, true, '§ 5 Mitgliedsbeiträge', 'Neu', current_date);
set local role anon;
select is((select body_de from public.statute_articles where article_number = '5'), 'Neu',
  'a visitor only sees the version in force');

select * from finish();
rollback;
