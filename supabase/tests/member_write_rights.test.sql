-- Card #111: who writes member records, role by role.
-- Run with: npm run db:test. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(47);

-- One person per role. Anna is a plain member, and the record being changed.
create temporary table people (n integer, name text, role_code text);
insert into people values
  (1, 'anna', null), (2, 'pat', 'president'), (3, 'sue', 'secretary'), (4, 'tina', 'treasurer'),
  (5, 'vic', 'vice'), (6, 'kai', 'auditor'), (7, 'cleo', 'culture'), (8, 'sam', 'sport'), (9, 'ada', 'advisor');

insert into auth.users (id, email, aud, role)
select format('00000000-0000-0000-0000-%s', lpad(n::text, 12, '0'))::uuid, name || '@test.local', 'authenticated', 'authenticated'
from people;

insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
select format('10000000-0000-0000-0000-%s', lpad(n::text, 12, '0'))::uuid,
  format('00000000-0000-0000-0000-%s', lpad(n::text, 12, '0'))::uuid,
  name, 'Test', name || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'worker'), 2025,
  (select id from public.admission_statuses where code = 'admitted'), now()
from people;

insert into public.board_roles (member_id, role_id, starts_on)
select format('10000000-0000-0000-0000-%s', lpad(p.n::text, 12, '0'))::uuid, t.id, '2026-01-01'
from people p join public.board_role_types t on t.code = p.role_code;

-- Signs in as person n, with the given factor.
create function pg_temp.sign_in(n integer, aal text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', format('00000000-0000-0000-0000-%s', lpad(n::text, 12, '0')),
    'role', 'authenticated', 'aal', aal)::text, true);
$$;

-- Number of records changed (0: the row is out of reach), or the error code.
create function pg_temp.try(statement text) returns text language plpgsql as $$
declare
  v_rows integer;
begin
  execute statement;
  get diagnostics v_rows = row_count;
  return v_rows::text;
exception when others then
  return sqlstate;
end;
$$;

create function pg_temp.change(n integer, change text) returns text language sql as $$
  select pg_temp.try(format('update public.members set %s where id = %L', change,
    format('10000000-0000-0000-0000-%s', lpad(n::text, 12, '0'))));
$$;
create function pg_temp.add_member(name text) returns text language sql as $$
  select pg_temp.try(format($i$
    insert into public.members (first_name, last_name, email, birth_date, address,
      fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
    values (%L, 'New', %L, '1995-05-05', 'Kaiserslautern',
      (select id from public.fee_categories where code = 'worker'), 2026,
      (select id from public.admission_statuses where code = 'admitted'), now())
  $i$, name, name || '@new.local'));
$$;

-- The same five tests for a board role that does not manage members.
create function pg_temp.other_role(n integer, role_code text) returns setof text language plpgsql as $$
begin
  perform pg_temp.sign_in(n, 'aal2');
  return next is(pg_temp.change(1, 'email = ''stolen@test.local'''), '0', role_code || ': cannot change the e-mail of a member');
  return next is(pg_temp.change(1, 'phone = ''x'''), '0', role_code || ': cannot change the phone of a member');
  return next is(pg_temp.add_member(role_code), '42501', role_code || ': cannot add a member');
  return next is(pg_temp.change(n, 'is_honorary = true'), '42501', role_code || ': cannot make themselves honorary');
  return next is(pg_temp.change(n, 'phone = ''0631 1'''), '1', role_code || ': still changes their own phone');
end;
$$;

set local role authenticated;

select * from pg_temp.other_role(4, 'treasurer');
select * from pg_temp.other_role(5, 'vice');
select * from pg_temp.other_role(6, 'auditor');
select * from pg_temp.other_role(7, 'culture');
select * from pg_temp.other_role(8, 'sport');
select * from pg_temp.other_role(9, 'advisor');

-- Chair and secretary: the sensitive fields of another member.
select pg_temp.sign_in(2, 'aal2');
select is(pg_temp.change(1, 'email = ''anna2@test.local'''), '1', 'chair: changes the e-mail of a member');
select is(pg_temp.change(1, 'auth_user_id = null'), '1', 'chair: unlinks a login account');
select is(pg_temp.change(1, 'admission_status_id = (select id from public.admission_statuses where code = ''rejected'')'), '1',
  'chair: changes the admission');
select is(pg_temp.change(1, 'fee_category_id = (select id from public.fee_categories where code = ''student'')'), '1',
  'chair: changes the fee category');
select is(pg_temp.add_member('chair'), '1', 'chair: adds a member');

select pg_temp.sign_in(3, 'aal2');
select is(pg_temp.change(1, 'email = ''anna@test.local'''), '1', 'secretary: changes the e-mail of a member');
select is(pg_temp.change(1, 'auth_user_id = ''00000000-0000-0000-0000-000000000001'''), '1', 'secretary: links a login account');
select is(pg_temp.change(1, 'admission_status_id = (select id from public.admission_statuses where code = ''admitted'')'), '1',
  'secretary: changes the admission');
select is(pg_temp.change(1, 'fee_category_id = (select id from public.fee_categories where code = ''worker'')'), '1',
  'secretary: changes the fee category');
select is(pg_temp.add_member('secretary'), '1', 'secretary: adds a member');

-- The right role without the second factor: a plain member.
select pg_temp.sign_in(2, 'aal1');
select is(pg_temp.change(1, 'email = ''stolen@test.local'''), '0', 'chair without 2FA: cannot change another member');
select is(pg_temp.change(2, 'is_honorary = true'), '42501', 'chair without 2FA: cannot make themselves honorary');
select is(pg_temp.add_member('aal1'), '42501', 'chair without 2FA: cannot add a member');

-- A plain member.
select pg_temp.sign_in(1, 'aal1');
select is(pg_temp.change(1, 'email = ''other@test.local'''), '42501', 'member: cannot change her own e-mail');
select is(pg_temp.change(2, 'phone = ''x'''), '0', 'member: cannot change another member');

-- Reading did not change.
select pg_temp.sign_in(8, 'aal2');
select is((select count(*) from public.members where email like '%@test.local'), 9::bigint,
  'sport: still reads every member');

-- The server links the login account at the first sign-in.
reset role;
select set_config('request.jwt.claims', '{"role": "service_role"}', true);
set local role service_role;
select is(pg_temp.change(1, 'auth_user_id = null'), '1', 'server: not limited');

reset role;
select * from finish();
rollback;
