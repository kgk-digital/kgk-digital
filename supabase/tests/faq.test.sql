-- Card #126: questions of the FAQ, who reads and who writes.
-- Run with: npm run db:test. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(10);

-- Sara: secretary general. Tom: treasurer. Anna: member.
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-00000000000' || v.n)::uuid, v.n || '@test.local', 'authenticated', 'authenticated'
from (values ('1'), ('2'), ('a')) as v(n);
insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, ('00000000-0000-0000-0000-00000000000' || v.n)::uuid,
  v.name, 'Test', lower(v.name) || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'worker'), 2025,
  (select id from public.admission_statuses where code = 'admitted'), now()
from (values ('1', 'Sara'), ('2', 'Tom'), ('a', 'Anna')) as v(n, name);
insert into public.board_roles (member_id, role_id, starts_on)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, t.id, '2026-01-01'
from (values ('1', 'secretary'), ('2', 'treasurer')) as v(n, role)
join public.board_role_types t on t.code = v.role;

-- Only ours: the demo questions of a local database are left aside.
delete from public.faq_entries;
insert into public.faq_entries (id, topic_id, question_de, answer_de, published)
select v.id::uuid, (select id from public.faq_topics where code = 'fees'), v.q, 'Antwort', v.published
from (values
  ('20000000-0000-0000-0000-000000000001', 'Veröffentlicht', true),
  ('20000000-0000-0000-0000-000000000002', 'Entwurf', false)
) as v(id, q, published);

create function pg_temp.act_as(n text, aal text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000000' || n, 'aal', aal)::text, true);
end $$;

-- Visitors and members: only published questions, no writing.
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select results_eq('select question_de from public.faq_entries', $$ values ('Veröffentlicht'::text) $$,
  'visitor: only the published question');
select throws_ok($$ insert into public.faq_entries (topic_id, question_de, answer_de)
  select id, 'x', 'y' from public.faq_topics limit 1 $$, '42501', null, 'visitor: cannot write');

set local role authenticated;
select pg_temp.act_as('a', 'aal1');
select results_eq('select question_de from public.faq_entries', $$ values ('Veröffentlicht'::text) $$,
  'member: only the published question');
select is_empty($$ update public.faq_entries set published = true returning id $$, 'member: cannot publish');

-- The treasurer is on the board, but does not write the FAQ.
select pg_temp.act_as('2', 'aal2');
select is_empty($$ update public.faq_entries set answer_de = 'x' returning id $$, 'treasurer: cannot change');

-- The secretary general, only with the second factor.
select pg_temp.act_as('1', 'aal1');
select throws_ok($$ insert into public.faq_entries (topic_id, question_de, answer_de)
  select id, 'x', 'y' from public.faq_topics limit 1 $$, '42501', null, 'secretary without second factor: cannot write');

select pg_temp.act_as('1', 'aal2');
select is((select count(*)::integer from public.faq_entries), 2, 'secretary: also sees the draft');
select lives_ok($$ insert into public.faq_entries (topic_id, question_de, answer_de)
  select id, 'Neu', 'Antwort' from public.faq_topics where code = 'other' $$, 'secretary: adds a question');
select isnt_empty($$ update public.faq_entries set published = true
  where id = '20000000-0000-0000-0000-000000000002' returning id $$, 'secretary: publishes the draft');
select isnt_empty($$ delete from public.faq_entries where question_de = 'Neu' returning id $$, 'secretary: deletes a question');

select * from finish();
rollback;
