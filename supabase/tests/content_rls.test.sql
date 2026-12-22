-- Card #60: constraints and access rules of events, registrations, assemblies
-- and attendance. Run with `npm run db:test`. Rolled back at the end.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(29);

-- Anna: member. Nora: application pending. Sam: sport. Sara: secretary general.
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-00000000000a', 'anna@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'nora@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000c', 'sam@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000d', 'sara@test.local', 'authenticated', 'authenticated');

insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, ('00000000-0000-0000-0000-00000000000' || v.n)::uuid,
  v.name, 'Test', lower(v.name) || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'worker'), 2025,
  (select id from public.admission_statuses where code = v.admission), now()
from (values ('a', 'Anna', 'admitted'), ('b', 'Nora', 'pending'), ('c', 'Sam', 'admitted'), ('d', 'Sara', 'admitted'))
  as v(n, name, admission);

insert into public.board_roles (member_id, role_id, starts_on) values
  ('10000000-0000-0000-0000-00000000000c', (select id from public.board_role_types where code = 'sport'), '2026-01-01'),
  ('10000000-0000-0000-0000-00000000000d', (select id from public.board_role_types where code = 'secretary'), '2026-01-01');

insert into public.events (id, category_id, title_de, starts_at, is_public, status_id)
select ('20000000-0000-0000-0000-00000000000' || v.n)::uuid,
  (select id from public.event_categories where code = 'sport'), 'Test ' || v.n, now() + interval '7 days', v.is_public,
  (select id from public.event_statuses where code = v.status)
from (values (1, true, 'published'), (2, false, 'published'), (3, true, 'draft')) as v(n, is_public, status);

insert into public.assemblies (id, type_id, fiscal_year, title_de, agenda_de, held_at, status_id) values
  ('30000000-0000-0000-0000-000000000001', (select id from public.assembly_types where code = 'ordinary'), 2026,
    'Test', 'TOP 1', now() + interval '20 days', (select id from public.assembly_statuses where code = 'scheduled'));

insert into public.registrations (event_id, member_id, status_id, consent_at) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-00000000000a',
    (select id from public.registration_statuses where code = 'confirmed'), now());
insert into public.registrations (event_id, guest_name, guest_email, status_id, consent_at) values
  ('20000000-0000-0000-0000-000000000001', 'Gast', 'gast@test.local',
    (select id from public.registration_statuses where code = 'confirmed'), now());

insert into public.attendance (assembly_id, member_id, status_id)
select '30000000-0000-0000-0000-000000000001', m.id, (select id from public.attendance_statuses where code = 'present')
from public.members m where m.email in ('anna@test.local', 'sam@test.local');

-- Constraints
select throws_ok($$insert into public.registrations (event_id, member_id, status_id, consent_at)
  select event_id, member_id, status_id, now() from public.registrations where member_id is not null$$,
  '23505', null, 'a member registers once per event');
select throws_ok($$insert into public.registrations (event_id, guest_name, guest_email, status_id, consent_at)
  select event_id, 'Other', 'GAST@test.local', status_id, now() from public.registrations where guest_email = 'gast@test.local'$$,
  '23505', null, 'a guest registers once per event, whatever the case of the e-mail');
select throws_ok($$insert into public.registrations (event_id, member_id, guest_name, guest_email, status_id, consent_at)
  select event_id, '10000000-0000-0000-0000-00000000000c', 'Both', 'both@test.local', status_id, now() from public.registrations limit 1$$,
  '23514', null, 'a registration is a member or a guest, not both');
select throws_ok($$insert into public.registrations (event_id, status_id, consent_at)
  select event_id, status_id, now() from public.registrations limit 1$$,
  '23514', null, 'a registration needs a person');
select throws_ok($$update public.attendance set proxy_member_id = member_id$$,
  '23514', null, 'nobody is their own proxy');
select throws_ok($$insert into public.statute_articles (article_number, version, sort_order, is_current, title_de, body_de)
  values ('T1', 1, 1, true, 'x', 'x'), ('T1', 2, 1, true, 'x', 'x')$$,
  '23505', null, 'one current version per article');

create function pg_temp.act_as(n text, aal text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000000' || n, 'aal', aal)::text, true);
end $$;

-- Visitor
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select is((select count(*)::int from public.events where title_de like 'Test _'), 1, 'visitor: public, published events only');
select is((select count(*)::int from public.event_categories), 6, 'visitor reads the categories');
select is((select count(*)::int from public.registrations), 0, 'visitor reads no registration');
select is((select count(*)::int from public.assemblies), 0, 'visitor reads no assembly');
select throws_ok($$insert into public.registrations (event_id, guest_name, guest_email, status_id, consent_at)
  select '20000000-0000-0000-0000-000000000001', 'x', 'x@test.local', id, now() from public.registration_statuses limit 1$$,
  '42501', null, 'visitor cannot write a registration directly');

-- Application pending
set local role authenticated;
select pg_temp.act_as('b', 'aal1');
select is((select count(*)::int from public.events where title_de like 'Test _'), 1, 'applicant: public events only');
select is((select count(*)::int from public.assemblies), 0, 'applicant reads no assembly');

-- Member
select pg_temp.act_as('a', 'aal1');
select is((select count(*)::int from public.events where title_de like 'Test _'), 2, 'member: public and member events, no draft');
select is((select count(*)::int from public.registrations), 1, 'member reads their own registration only');
select is((select count(*)::int from public.assemblies where title_de = 'Test'), 1, 'member reads the assemblies');
select is((select count(*)::int from public.attendance), 1, 'member reads their own attendance only');
select throws_ok($$insert into public.events (category_id, title_de, starts_at, status_id)
  select c.id, 'x', now(), s.id from public.event_categories c, public.event_statuses s limit 1$$,
  '42501', null, 'member creates no event');

-- Sport, without and with the second factor
select pg_temp.act_as('c', 'aal1');
select is((select count(*)::int from public.events where title_de like 'Test _'), 2, 'sport without 2FA is a plain member');
select pg_temp.act_as('c', 'aal2');
select is((select count(*)::int from public.events where title_de like 'Test _'), 3, 'sport reads the drafts');
select is((select count(*)::int from public.registrations), 2, 'sport reads all registrations');
select lives_ok($$update public.events set title_de = 'Test 1' where id = '20000000-0000-0000-0000-000000000001'$$,
  'sport changes an event');
select is_empty($$update public.assemblies set title_de = 'x' returning id$$, 'sport changes no assembly');

-- Secretary general, without and with the second factor
select pg_temp.act_as('d', 'aal1');
select is_empty($$update public.events set title_de = 'x' returning id$$, 'secretary without 2FA changes no event');
select pg_temp.act_as('d', 'aal2');
select is((select count(*)::int from public.registrations where event_id = '20000000-0000-0000-0000-000000000001'), 2,
  'secretary reads all registrations, like the whole board');
select isnt_empty($$update public.events set title_de = 'Test 1' where id = '20000000-0000-0000-0000-000000000001' returning id$$,
  'secretary changes an event');
select isnt_empty($$delete from public.events where id = '20000000-0000-0000-0000-000000000003' returning id$$, 'secretary deletes an event');
select isnt_empty($$update public.assemblies set location = 'Rathaus' returning id$$, 'secretary changes an assembly');
select is((select count(*)::int from public.attendance), 2, 'secretary reads the attendance of everyone');

select * from finish();
rollback;
