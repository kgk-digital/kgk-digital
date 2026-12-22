-- Card #90: invitation, queue, attendance with proxies, closing. Rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(36);

-- Fiscal year 2090 for the members; nobody else is a member then.
-- Sara: secretary general. Ana, Ben, Cleo, Dan: paid. Eva: not paid.
-- Hugo: honorary. Paul: only applied. Tom: treasurer, not paid.
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-00000000000' || v.n)::uuid, v.n || '@test.local', 'authenticated', 'authenticated'
from (values ('1'), ('a'), ('9')) as v(n);
insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at, is_honorary)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid,
  case when v.n in ('1', 'a', '9') then ('00000000-0000-0000-0000-00000000000' || v.n)::uuid end,
  v.name, 'Test', lower(v.name) || '@test.local', '1995-05-05', 'Kaiserslautern',
  (select id from public.fee_categories where code = 'worker'), 2020,
  (select id from public.admission_statuses where code = v.admission), now(), v.name = 'Hugo'
from (values ('1', 'Sara', 'admitted'), ('a', 'Ana', 'admitted'), ('b', 'Ben', 'admitted'), ('c', 'Cleo', 'admitted'),
  ('d', 'Dan', 'admitted'), ('e', 'Eva', 'admitted'), ('f', 'Hugo', 'admitted'), ('8', 'Paul', 'pending'),
  ('9', 'Tom', 'admitted')) as v(n, name, admission);
-- Invitations and the number of members count everybody: the demo members of a
-- local database (supabase/seed) are no members during this test.
update public.members set admission_status_id = (select id from public.admission_statuses where code = 'rejected')
where email not like '%@test.local';
-- Everybody has paid every year so far, except Eva and Tom the last one.
insert into public.memberships (member_id, fiscal_year, amount_due, paid, paid_at)
select m.id, y, 30, true, now() from public.members m, generate_series(2020, 2027) y
where m.email like '%@test.local' and m.first_name not in ('Paul', 'Hugo')
  and not (m.first_name in ('Eva', 'Tom') and y = (select extract(year from now() - interval '9 months')::integer));
insert into public.board_roles (member_id, role_id, starts_on)
select ('10000000-0000-0000-0000-00000000000' || v.n)::uuid, t.id, '2026-01-01'
from (values ('1', 'secretary'), ('9', 'treasurer')) as v(n, role)
join public.board_role_types t on t.code = v.role;

-- 1: in exactly 7 days. 2: in 6 days. 3: one hour ago. 4: yesterday, cancelled.
insert into public.assemblies (id, type_id, fiscal_year, title_de, agenda_de, held_at, status_id)
select ('30000000-0000-0000-0000-00000000000' || v.n)::uuid,
  (select id from public.assembly_types where code = 'ordinary'),
  (select extract(year from now() - interval '9 months')::integer), 'Test', 'TOP 1', v.held_at,
  (select id from public.assembly_statuses where code = v.status)
from (values
  (1, now() + interval '7 days', 'scheduled'), (2, now() + interval '6 days', 'scheduled'),
  (3, now() - interval '1 hour', 'scheduled'), (4, now() - interval '1 day', 'cancelled')
) as v(n, held_at, status);

create function pg_temp.act_as(n text, aal text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000000' || n, 'aal', aal)::text, true);
end $$;
create function pg_temp.assembly(n integer) returns uuid language sql as $$
  select ('30000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
-- Entries as "a:present b:absent>a" (b represented by a).
create function pg_temp.attend(n integer, list text) returns text language sql as $$
  select public.record_attendance(pg_temp.assembly(n), jsonb_agg(jsonb_build_object(
    'member', '10000000-0000-0000-0000-00000000000' || split_part(item, ':', 1),
    'status', split_part(split_part(item, ':', 2), '>', 1),
    'proxy', case when item like '%>%' then '10000000-0000-0000-0000-00000000000' || split_part(item, '>', 2) end)))
  from unnest(string_to_array(list, ' ')) item;
$$;

set local role authenticated;
-- Who may do it.
select pg_temp.act_as('a', 'aal2');
select throws_ok($$select public.send_assembly_invitation(pg_temp.assembly(1))$$, '42501', null, 'a member does not invite');
select pg_temp.act_as('9', 'aal2');
select throws_ok($$select pg_temp.attend(3, 'a:present')$$, '42501', null, 'the treasurer does not record attendance');
select throws_ok($$select public.change_assembly(pg_temp.assembly(3), 'close')$$, '42501', null, 'nor closes an assembly');
select throws_ok('select 1 from public.email_queue', '42501', null, 'the queue is closed, also for the board');
select throws_ok('select public.claim_email_queue(10)', '42501', null, 'only the server takes e-mails from the queue');
select pg_temp.act_as('1', 'aal1');
select throws_ok($$select public.send_assembly_invitation(pg_temp.assembly(1))$$, '42501', null, 'nothing without second factor');

-- 1. Invitation
select pg_temp.act_as('1', 'aal2');
select is(public.send_assembly_invitation(pg_temp.assembly(2)), 'too_late', '6 days before is too late');
select is(public.send_assembly_invitation(pg_temp.assembly(3)), 'not_possible', 'no invitation to the past');
select is(public.send_assembly_invitation(pg_temp.assembly(4)), 'not_possible', 'nor to a cancelled assembly');
select is(public.send_assembly_invitation(pg_temp.assembly(1)), 'sent', 'exactly 7 days before is in time');
select is(public.send_assembly_invitation(pg_temp.assembly(1)), 'not_possible', 'only once');
select isnt((select invitation_sent_at from public.assemblies where id = pg_temp.assembly(1)), null, 'the day is kept');
select is(public.send_assembly_invitation(pg_temp.assembly(2), true), 'sent', 'late, when the board insists');
select is((select waiting from public.assembly_invitation_queue(pg_temp.assembly(1))), 8,
  'every member gets one, the applicant none');

-- 2. Attendance
select is(pg_temp.attend(1, 'a:present'), 'not_open', 'no attendance before the day');
select is(pg_temp.attend(4, 'a:present'), 'not_open', 'nor for a cancelled assembly');
select is(pg_temp.attend(3, '8:present'), 'invalid', 'an applicant does not attend');
select is(pg_temp.attend(3, 'a:sleeping'), 'invalid', 'unknown status');
select is(pg_temp.attend(3, 'a:present b:present>a'), 'proxy_of_present', 'who is there needs no proxy');
select is(pg_temp.attend(3, 'a:absent b:absent>a'), 'proxy_absent', 'the holder must be there');
select is(pg_temp.attend(3, 'b:absent>a'), 'proxy_absent', 'and on the list');
select is(pg_temp.attend(3, 'a:present b:absent>a c:absent>a d:excused>a'), 'too_many_proxies', 'three proxies are too many');
select is((select count(*)::integer from public.attendance where assembly_id = pg_temp.assembly(3)), 0, 'a refused list saves nothing');
select is(public.change_assembly(pg_temp.assembly(3), 'close'), 'no_attendance', 'not closed without attendance');
select is(pg_temp.attend(3, 'a:present b:absent>a c:absent>a d:absent e:present f:present 1:present 9:absent'), 'saved', 'two proxies are allowed');
select is(pg_temp.attend(3, 'a:present b:absent>a c:absent d:absent e:present f:present 1:present 9:absent'), 'saved', 'and the list can be corrected');

-- 3. Closing
select is(public.change_assembly(pg_temp.assembly(1), 'close'), 'not_possible', 'not closed before it took place');
select is(public.change_assembly(pg_temp.assembly(3), 'cancel'), 'not_possible', 'not cancelled once it has started');
select is(public.change_assembly(pg_temp.assembly(3), 'close'), 'done', 'closed');
select is((select member_count from public.assemblies where id = pg_temp.assembly(3)), 8, 'number of members kept');
select results_eq($$select m.first_name from public.attendance att join public.members m on m.id = att.member_id
  where att.assembly_id = pg_temp.assembly(3) and att.had_vote order by 1$$,
  array['Ana', 'Ben', 'Cleo', 'Dan', 'Sara'], 'who paid had the vote; Eva, Hugo and Tom had not');
select results_eq($$select m.first_name || ' ' || v.assemblies_attended
  from public.voting_rights((select fiscal_year from public.assemblies where id = pg_temp.assembly(3))) v
  join public.members m on m.id = v.member_id where m.first_name in ('Ana', 'Ben', 'Dan') and m.email like '%@test.local' order by 1$$,
  array['Ana 1', 'Ben 1', 'Dan 0'], 'present and represented members attended, absent ones did not');
select is(pg_temp.attend(3, 'a:absent'), 'not_open', 'a closed assembly does not change');
select is(public.change_assembly(pg_temp.assembly(3), 'reopen'), 'done', 'reopened to correct a mistake');

-- Queue, as the server.
reset role;
select is((select count(*)::integer from public.claim_email_queue(5)), 5, 'no more than the limit of the day');
select is((select count(*)::integer from public.claim_email_queue(5)), 0, 'those on their way count too');

select * from finish();
rollback;
