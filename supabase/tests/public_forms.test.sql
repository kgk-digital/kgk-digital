-- Card #119: messages of visitors, limit per IP, deletion after 3 years.
-- Run with: npm run db:test. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(13);

-- a: secretary, b: sport, c: member without a role.
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-00000000000' || n)::uuid, 'x119-' || n || '@test.local', 'authenticated', 'authenticated'
from unnest(array['a', 'b', 'c']) n;
insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select ('10000000-0000-0000-0000-00000000000' || n)::uuid, ('00000000-0000-0000-0000-00000000000' || n)::uuid,
  'Person ' || n, 'Test', 'x119-' || n || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'worker'), 2025,
  (select id from public.admission_statuses where code = 'admitted'), now()
from unnest(array['a', 'b', 'c']) n;
insert into public.board_roles (member_id, role_id, starts_on)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, t.id, '2026-01-01'
from (values ('a', 'secretary'), ('b', 'sport')) as v(n, role)
join public.board_role_types t on t.code = v.role;

create function pg_temp.act_as(n text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000000' || n, 'aal', 'aal2')::text, true);
end $$;

-- What the server writes (secret key).
insert into public.messages (kind, sender_name, sender_email, topic, subject, body, locale, created_at) values
  ('contact', 'Ada Test', 'ada@test.local', 'general', 'general', 'x119 new', 'fr', now() - interval '2 days'),
  ('mentoring', 'Bob Test', 'bob@test.local', null, 'mentoring', 'x119 old', 'de', now() - interval '3 years 1 day');
select throws_ok($$insert into public.messages (kind, body) values ('contact', 'x119 nobody')$$, '23514', null,
  'a visitor''s message always says who to answer');

set local role anon;
select throws_ok($$insert into public.messages (kind, sender_name, sender_email, body, locale)
  values ('contact', 'Bot', 'bot@test.local', 'x119 spam', 'de')$$, '42501', null, 'a visitor does not write the table directly');
select throws_ok($$select public.allow_form_attempt('message', 'h', 5, '1 hour')$$, '42501', null,
  'nor counts attempts himself');

set local role authenticated;
select pg_temp.act_as('a');
select is((select count(*) from public.messages where body like 'x119%'), 2::bigint, 'the secretary reads the messages');
select pg_temp.act_as('b');
select is((select count(*) from public.messages where body like 'x119%'), 0::bigint, 'another board member does not');
select pg_temp.act_as('c');
select is((select count(*) from public.messages where body like 'x119%'), 0::bigint, 'a member does not');
select is_empty($$update public.messages set body = 'x' where body like 'x119%' returning id$$, 'nobody changes a message');

reset role;
set local role service_role;
select ok((select bool_and(public.allow_form_attempt('membership', 'x119-ip', 3, '1 hour')) from generate_series(1, 3)),
  'three applications from one address pass');
select ok(not public.allow_form_attempt('membership', 'x119-ip', 3, '1 hour'), 'the fourth is refused');
select ok(public.allow_form_attempt('membership', 'x119-other', 3, '1 hour'), 'another address is counted apart');
select ok(public.allow_form_attempt('message', 'x119-ip', 5, '1 hour'), 'and so is another form');

reset role;
update public.form_attempts set created_at = now() - interval '2 days' where ip_hash = 'x119-other';
select public.delete_expired_form_data();
select results_eq($$select body from public.messages where body like 'x119%'$$, $$values ('x119 new')$$,
  'messages older than 3 years are deleted');
select is((select count(*) from cron.job where jobname = 'delete-expired-form-data'), 1::bigint, 'every night');

select * from finish();
rollback;
