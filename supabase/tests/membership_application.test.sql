-- Card #77: saving a membership application.
-- Run with `npm run db:test` (card #62, local Supabase must be running).
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(10);

-- A minor (guardian agrees), as the Server Action sends it.
select is(
  public.submit_membership_application(
    'Lea', 'Test', 'Lea@Test.Local', '', '2009-03-01', 'Kaiserslautern',
    'student', 2026, true, true, false
  ),
  'created',
  'a new application is saved'
);

select is(
  (select s.code from public.members m join public.admission_statuses s on s.id = m.admission_status_id
   where m.email = 'lea@test.local'),
  'pending',
  'the application waits for the assembly (status pending)'
);

select ok(
  (select phone is null and guardian_consent_at is not null and consent_at is not null and wants_mentor
   from public.members where email = 'lea@test.local'),
  'e-mail in lower case, empty phone stored as null, consents dated'
);

select is(
  (select f.code from public.members m join public.fee_categories f on f.id = m.fee_category_id
   where m.email = 'lea@test.local'),
  'student',
  'the fee category is linked by its code'
);

-- An adult: no guardian consent date.
select is(
  public.submit_membership_application(
    'Max', 'Test', 'max@test.local', '+49 631 1', '1990-01-01', 'Kaiserslautern',
    'worker', 2026, false, false, true
  ),
  'created',
  'an adult application is saved'
);

select ok(
  (select guardian_consent_at is null from public.members where email = 'max@test.local'),
  'no guardian consent date for an adult'
);

-- Same e-mail again, other case: nothing new is saved.
select is(
  public.submit_membership_application(
    'Lea', 'Again', 'LEA@test.local', '', '2009-03-01', 'Kaiserslautern',
    'student', 2026, true, false, false
  ),
  'email_taken',
  'an e-mail already used is refused, case ignored'
);

select throws_ok(
  $$ select public.submit_membership_application(
    'Zoe', 'Test', 'zoe@test.local', '', '1990-01-01', 'Kaiserslautern',
    'retired', 2026, false, false, false) $$,
  '22023',
  null,
  'an unknown fee category is an error'
);

-- A member cannot change the date of the guardian's consent (guard of card #62).
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e1', 'lea@test.local', 'authenticated', 'authenticated');
update public.members set auth_user_id = '00000000-0000-0000-0000-0000000000e1' where email = 'lea@test.local';
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-0000-0000-0000000000e1", "role": "authenticated", "aal": "aal1"}', true);
select throws_ok(
  $$ update public.members set guardian_consent_at = null where email = 'lea@test.local' $$,
  '42501', 'Only the chair or the secretary can change these fields',
  'a member cannot change the date of the guardian consent'
);
reset role;
select set_config('request.jwt.claims', '', true);

-- Visitors cannot call it directly (only the server, with the secret key).
set local role anon;
select throws_ok(
  $$ select public.submit_membership_application(
    'Eve', 'Test', 'eve@test.local', '', '1990-01-01', 'Kaiserslautern',
    'worker', 2026, false, false, false) $$,
  '42501',
  null,
  'anon may not call the function'
);
reset role;

select * from finish();
rollback;
