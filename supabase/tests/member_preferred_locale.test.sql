-- Card #125: language of the member's e-mails.
-- Run with: npm run db:test. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(12);

-- 1. Membership application: the language of the form is kept.
select is(public.submit_membership_application('Lina', 'Test', 'lina@test.local', '', '1995-05-05', 'Kaiserslautern',
  'student', public.current_fiscal_year(), false, false, false, 'fr'), 'created', 'application in French');
select is((select preferred_locale from public.members where email = 'lina@test.local'), 'fr',
  'the language of the form is saved');
select is(public.submit_membership_application('Omar', 'Test', 'omar@test.local', '', '1995-05-05', 'Kaiserslautern',
  'student', public.current_fiscal_year(), false, false, false, 'es'), 'created', 'unknown language: still saved');
select is((select preferred_locale from public.members where email = 'omar@test.local'), null,
  'an unknown language is not kept');
select is(public.submit_membership_application('Ida', 'Test', 'ida@test.local', '', '1995-05-05', 'Kaiserslautern',
  'student', public.current_fiscal_year(), false, false, false), 'created', 'the old call without language still works');

-- 2. The member changes it on "Mein Profil".
-- Sara: secretary general. Anna: member who chose French. Ben: no language.
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-00000000000a', 'anna@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-000000000001', 'sara@test.local', 'authenticated', 'authenticated');

insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select v.id::uuid, v.auth_id::uuid, v.name, 'Test', lower(v.name) || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'student'), public.current_fiscal_year(),
  (select id from public.admission_statuses where code = 'admitted'), now()
from (values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'Anna'),
  ('10000000-0000-0000-0000-00000000000b', null, 'Ben'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'Sara')
) as v(id, auth_id, name);

insert into public.board_roles (member_id, role_id, starts_on)
select '10000000-0000-0000-0000-000000000001', id, '2026-01-01' from public.board_role_types where code = 'secretary';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated", "aal": "aal1"}', true);
select lives_ok($$
  update public.members set preferred_locale = 'fr' where id = '10000000-0000-0000-0000-00000000000a'
$$, 'member: chooses the language of their e-mails');
select throws_ok($$
  update public.members set preferred_locale = 'es' where id = '10000000-0000-0000-0000-00000000000a'
$$, '23514', null, 'only German, French or English');
select is((select preferred_locale from public.members where id = '10000000-0000-0000-0000-00000000000a'), 'fr',
  'members can read their language');

-- 3. Group e-mails: one language when it is known, otherwise all three.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated", "aal": "aal2"}', true);
reset role;
insert into public.assemblies (id, type_id, fiscal_year, title_de, agenda_de, held_at, status_id)
select '30000000-0000-0000-0000-000000000001', (select id from public.assembly_types where code = 'ordinary'),
  public.current_fiscal_year(), 'Test', 'TOP 1', now() + interval '20 days',
  (select id from public.assembly_statuses where code = 'scheduled');
set local role authenticated;
select is(public.send_assembly_invitation('30000000-0000-0000-0000-000000000001'), 'sent', 'the secretary invites');
reset role;

select results_eq($$
  select locale, payload ->> 'languageKnown' from public.email_queue
  where template = 'assembly-invitation' and recipient_email in ('anna@test.local', 'ben@test.local')
  order by recipient_email
$$, $$ values ('fr'::text, 'true'::text), ('de', 'false') $$, 'invitation: French for Anna, every language for Ben');

update public.settings set value = to_jsonb(((now() at time zone 'Europe/Berlin')::date + 10)::text)
where key = 'fee.due_date';
select ok(public.queue_fee_reminders() >= 2, 'reminders queued');
select results_eq($$
  select locale, payload ->> 'languageKnown' from public.email_queue
  where template = 'fee-reminder' and recipient_email in ('anna@test.local', 'ben@test.local')
  order by recipient_email
$$, $$ values ('fr'::text, 'true'::text), ('de', 'false') $$, 'fee reminder: French for Anna, every language for Ben');

select * from finish();
rollback;
