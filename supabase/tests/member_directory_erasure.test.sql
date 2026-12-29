-- Card #128: the erasure of a member (card #124) also deletes the directory entry.
-- Run with: npm run db:test. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(3);

-- Sara: secretary general. Lea: member who asks for erasure.
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-00000000000' || v.n)::uuid, v.n || '@test.local', 'authenticated', 'authenticated'
from (values ('1'), ('a'), ('b')) as v(n);
insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, ('00000000-0000-0000-0000-00000000000' || v.n)::uuid,
  v.name, 'Test', lower(v.name) || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'student'), public.current_fiscal_year(),
  (select id from public.admission_statuses where code = 'admitted'), now()
from (values ('1', 'Sara'), ('a', 'Lea'), ('b', 'Ben')) as v(n, name);
insert into public.board_roles (member_id, role_id, starts_on) values
  ('10000000-0000-0000-0000-000000000001', (select id from public.board_role_types where code = 'secretary'), '2026-01-01');

-- Lea and Ben are in the directory.
insert into public.member_directory_entries (member_id, city, occupation) values
  ('10000000-0000-0000-0000-00000000000a', 'Kaiserslautern', 'Studentin'), ('10000000-0000-0000-0000-00000000000b', 'Kaiserslautern', 'Ingenieur');

set local role authenticated;
select set_config('request.jwt.claims', json_build_object(
  'role', 'authenticated', 'sub', '00000000-0000-0000-0000-000000000001', 'aal', 'aal2')::text, true);
select is(public.anonymise_member('10000000-0000-0000-0000-00000000000a', current_date) ->> 'outcome', 'erased',
  'secretary erases Lea');
reset role;

select is((select count(*) from public.member_directory_entries where member_id = '10000000-0000-0000-0000-00000000000a'), 0::bigint,
  'her directory entry is gone');
select is((select count(*) from public.member_directory_entries where member_id = '10000000-0000-0000-0000-00000000000b'), 1::bigint,
  'the entry of another member stays');

select * from finish();
rollback;
