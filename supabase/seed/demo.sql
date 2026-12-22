-- Demo data for local development and previews (card #69). NEVER in production.
-- Loaded by "npm run db:reset" after the migrations (supabase/config.jsonc,
-- db.seed.sql_paths). Reference data (statuses, categories, roles, rules,
-- settings) comes with the migrations, not from here.
--
-- Sign in with one of these addresses on /anmelden; the link arrives in
-- Mailpit (http://127.0.0.1:54324). Board accounts set up the authenticator
-- app at their first sign-in. Fiscal years start on 1 October (statute § 1.4),
-- so 2026 is 2026/27.
--
--   vorsitz@kgk.test     Chair            fees paid, active
--   sekretariat@kgk.test Secretary        fees paid, active
--   kasse@kgk.test       Treasurer        fees paid, active
--   pruefung@kgk.test    Auditor          fees paid, active
--   sport@kgk.test       Sport            2026/27 reported, waits for the treasurer
--   lea@kgk.test         Member           joined 2026/27, paid
--   paul@kgk.test        Member           joined 2025/26, nothing paid: dormant
--                                         while fee.due_date is empty or not passed,
--                                         excluded once it has passed (card #118)
--   tom@kgk.test         Member           last fee paid in 2023/24 (excluded)
--   ehren@kgk.test       Honorary member  no fee
--   anna@kgk.test        Applicant        waits for the assembly
--
-- The pgTAP tests run after this file (CI and "npx supabase test db"). They
-- only count their own rows, so keep the demo data out of the tables they
-- count in full: no registrations, assemblies or attendance here.

-- ---------------------------------------------------------------------------
-- Members
-- ---------------------------------------------------------------------------
insert into public.members (
  first_name, last_name, email, phone, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id,
  is_honorary, wants_mentor, newsletter_opt_in, consent_at
)
select d.first_name, d.last_name, d.email, d.phone, d.birth_date::date, d.address,
  fc.id, d.joined, st.id, d.honorary, d.mentor, d.newsletter, now()
from (values
  ('Amara', 'Vorsitz', 'vorsitz@kgk.test', '+49 631 1000001', '1985-03-12', 'Musterstraße 1, 67655 Kaiserslautern', 'worker', 2024, 'admitted', false, false, true),
  ('Boris', 'Schrift', 'sekretariat@kgk.test', '+49 631 1000002', '1990-07-08', 'Musterstraße 2, 67655 Kaiserslautern', 'worker', 2024, 'admitted', false, false, true),
  ('Clara', 'Kasse', 'kasse@kgk.test', '+49 631 1000003', '1998-11-20', 'Musterstraße 3, 67655 Kaiserslautern', 'student', 2025, 'admitted', false, false, false),
  ('David', 'Pruefer', 'pruefung@kgk.test', null, '1979-01-30', 'Musterstraße 4, 67655 Kaiserslautern', 'worker', 2024, 'admitted', false, false, false),
  ('Eric', 'Sport', 'sport@kgk.test', '+49 631 1000005', '2001-05-17', 'Musterstraße 5, 67655 Kaiserslautern', 'student', 2025, 'admitted', false, false, true),
  ('Lea', 'Student', 'lea@kgk.test', null, '2004-09-02', 'Musterstraße 6, 67655 Kaiserslautern', 'student', 2026, 'admitted', false, true, true),
  ('Paul', 'Mitglied', 'paul@kgk.test', '+49 631 1000007', '1996-02-14', 'Musterstraße 7, 67655 Kaiserslautern', 'worker', 2025, 'admitted', false, false, false),
  ('Tom', 'Alt', 'tom@kgk.test', null, '1988-12-01', 'Musterstraße 8, 67655 Kaiserslautern', 'worker', 2023, 'admitted', false, false, false),
  ('Marie', 'Ehren', 'ehren@kgk.test', null, '1960-04-25', 'Musterstraße 9, 67655 Kaiserslautern', 'worker', 2024, 'admitted', true, false, true),
  ('Anna', 'Antrag', 'anna@kgk.test', '+49 631 1000010', '2003-08-19', 'Musterstraße 10, 67655 Kaiserslautern', 'student', 2026, 'pending', false, true, false)
) as d (first_name, last_name, email, phone, birth_date, address, category, joined, admission, honorary, mentor, newsletter)
join public.fee_categories fc on fc.code = d.category
join public.admission_statuses st on st.code = d.admission;

-- ---------------------------------------------------------------------------
-- Board mandates (running, no end date)
-- ---------------------------------------------------------------------------
insert into public.board_roles (member_id, role_id, starts_on)
select m.id, t.id, '2024-10-01'
from (values
  ('vorsitz@kgk.test', 'president'),
  ('sekretariat@kgk.test', 'secretary'),
  ('kasse@kgk.test', 'treasurer'),
  ('pruefung@kgk.test', 'auditor'),
  ('sport@kgk.test', 'sport')
) as d (email, role)
join public.members m on m.email = d.email
join public.board_role_types t on t.code = d.role;

-- ---------------------------------------------------------------------------
-- Fees: confirmed payments, and the paid fiscal years that go with them
-- ---------------------------------------------------------------------------
-- Confirmed by hand for the demo, so there is no confirmed_by account.
insert into public.payments (member_id, fiscal_year, method_id, amount, paid_on, state_id, reference)
select m.id, d.fiscal_year, pm.id, d.amount, d.paid_on::date, ps.id,
  format('Mitgliedsbeitrag %s/%s %s %s', d.fiscal_year, lpad(((d.fiscal_year + 1) % 100)::text, 2, '0'), m.first_name, m.last_name)
from (values
  ('vorsitz@kgk.test', 2024, 'bank_transfer', 30.00, '2024-10-20', 'confirmed'),
  ('vorsitz@kgk.test', 2025, 'bank_transfer', 30.00, '2025-10-15', 'confirmed'),
  ('vorsitz@kgk.test', 2026, 'paypal', 30.00, '2026-10-10', 'confirmed'),
  ('sekretariat@kgk.test', 2024, 'bank_transfer', 30.00, '2024-11-02', 'confirmed'),
  ('sekretariat@kgk.test', 2025, 'bank_transfer', 30.00, '2025-11-05', 'confirmed'),
  ('sekretariat@kgk.test', 2026, 'bank_transfer', 30.00, '2026-11-03', 'confirmed'),
  ('kasse@kgk.test', 2025, 'paypal', 25.00, '2025-10-30', 'confirmed'),
  ('kasse@kgk.test', 2026, 'paypal', 25.00, '2026-10-28', 'confirmed'),
  ('pruefung@kgk.test', 2024, 'bank_transfer', 30.00, '2024-12-01', 'confirmed'),
  ('pruefung@kgk.test', 2025, 'bank_transfer', 30.00, '2025-12-01', 'confirmed'),
  ('pruefung@kgk.test', 2026, 'bank_transfer', 30.00, '2026-12-01', 'confirmed'),
  ('sport@kgk.test', 2025, 'paypal', 25.00, '2025-11-12', 'confirmed'),
  ('sport@kgk.test', 2026, 'bank_transfer', 25.00, '2026-12-10', 'declared'),
  ('lea@kgk.test', 2026, 'paypal', 25.00, '2026-11-20', 'confirmed'),
  ('tom@kgk.test', 2023, 'bank_transfer', 30.00, '2023-10-25', 'confirmed')
) as d (email, fiscal_year, method, amount, paid_on, state)
join public.members m on m.email = d.email
join public.payment_methods pm on pm.code = d.method
join public.payment_states ps on ps.code = d.state;

-- Only confirmed payments make a fiscal year paid ("Eric" still waits).
insert into public.memberships (member_id, fiscal_year, amount_due, paid, paid_at)
select p.member_id, p.fiscal_year, p.amount, true, p.paid_on::timestamptz
from public.payments p
join public.payment_states ps on ps.id = p.state_id and ps.code = 'confirmed'
join public.members m on m.id = p.member_id and m.email like '%@kgk.test';

-- ---------------------------------------------------------------------------
-- Events (published and draft)
-- ---------------------------------------------------------------------------
insert into public.events (
  category_id, title_de, title_fr, title_en, description_de, location,
  starts_at, ends_at, is_public, capacity, status_id
)
select c.id, d.title_de, d.title_fr, d.title_en, d.description_de, d.location,
  d.starts_at::timestamptz, d.ends_at::timestamptz, d.is_public, d.capacity, s.id
from (values
  ('sport', 'Fußballturnier', 'Tournoi de football', 'Football tournament',
    'Offenes Turnier für alle, Mannschaften werden vor Ort gebildet.', 'Sportplatz Uni-Ost',
    '2027-01-16 14:00+01', '2027-01-16 18:00+01', true, 40, 'published'),
  ('culture', 'Kulturabend mit Essen', 'Soirée culturelle avec repas', 'Cultural evening with dinner',
    'Musik, Tanz und Spezialitäten aus Kamerun. Nur für Mitglieder.', 'Gemeindesaal Kaiserslautern',
    '2027-02-06 18:00+01', '2027-02-06 23:00+01', false, 80, 'published'),
  ('career', 'Workshop Bewerbung in Deutschland', 'Atelier candidature en Allemagne', 'Workshop: applying for jobs in Germany',
    'Lebenslauf, Anschreiben und Vorstellungsgespräch.', 'Online',
    '2027-02-20 10:00+01', '2027-02-20 12:00+01', true, null, 'draft')
) as d (category, title_de, title_fr, title_en, description_de, location, starts_at, ends_at, is_public, capacity, status)
join public.event_categories c on c.code = d.category
join public.event_statuses s on s.code = d.status;

-- ---------------------------------------------------------------------------
-- Payment settings with made-up values, so the payment pages can be tried.
-- The IBAN is the usual test number of the German banks; it belongs to no one.
-- ---------------------------------------------------------------------------
update public.settings set value = '"https://paypal.me/kgkdemo"'::jsonb
where key = 'payment.paypal_me_url';

update public.settings set value = jsonb_build_object(
  'holder', 'KGK e.V. (Demo)',
  'bank', 'Demo-Bank',
  'iban', 'DE89 3704 0044 0532 0130 00',
  'bic', 'COBADEFFXXX')
where key = 'payment.bank';
