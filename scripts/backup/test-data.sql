-- Made-up data for the backup test in CI (card #94). Never use it elsewhere.
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-00000000000a', 'zoe@test.local', 'authenticated', 'authenticated');
insert into public.members (id, auth_user_id, first_name, last_name, email, birth_date, phone, address,
  fee_category_id, joined_fiscal_year, admission_status_id, consent_at)
values ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a',
  'Zoé', E'Mül\\ler; "x"', 'zoe@test.local', '1995-05-05', '0631 1', E'Street 1\nKaiserslautern',
  (select id from public.fee_categories where code = 'worker'), 2025,
  (select id from public.admission_statuses where code = 'admitted'), now());
insert into public.memberships (member_id, fiscal_year, amount_due)
values ('10000000-0000-0000-0000-00000000000a', 2026, 30);
insert into public.board_roles (member_id, role_id, starts_on)
values ('10000000-0000-0000-0000-00000000000a',
  (select id from public.board_role_types where code = 'president'), '2026-01-01');
