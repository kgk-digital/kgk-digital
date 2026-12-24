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
-- Dates are relative to the day the seed runs (public.current_fiscal_year(),
-- current_date): the demo stays valid without editing this file every year.
-- Below, "this year" is the current fiscal year, "last year" the one before.
--
--   vorsitz@kgk.test     Chair            fees paid, active
--   sekretariat@kgk.test Secretary        fees paid, active
--   kasse@kgk.test       Treasurer        fees paid, active
--   pruefung@kgk.test    Auditor          fees paid, active
--   sport@kgk.test       Sport            this year reported, waits for the treasurer
--   lea@kgk.test         Member           joined this year, paid
--   paul@kgk.test        Member           joined last year, nothing paid: dormant
--                                         while fee.due_date is empty or not passed,
--                                         excluded once it has passed (card #118)
--   tom@kgk.test         Member           last fee paid 3 years ago (excluded)
--   ehren@kgk.test       Honorary member  no fee
--   anna@kgk.test        Applicant        waits for the assembly
--
-- The pgTAP tests run after this file (CI and "npx supabase test db"). They
-- only count their own rows, so keep the demo data out of the tables they
-- count in full: no registrations, assemblies or attendance here.

-- ---------------------------------------------------------------------------
-- Members
-- ---------------------------------------------------------------------------
-- Phone numbers: range (0)171 39200 00-99, reserved by the mobile operators
-- for films and examples (Bundesnetzagentur, "Drama Numbers"): no real person.
-- "joined": fiscal year of admission, relative to this year (0 = this year).
insert into public.members (
  first_name, last_name, email, phone, birth_date, address,
  fee_category_id, joined_fiscal_year, admission_status_id,
  is_honorary, wants_mentor, newsletter_opt_in, consent_at
)
select d.first_name, d.last_name, d.email, d.phone, d.birth_date::date, d.address,
  fc.id, public.current_fiscal_year() + d.joined, st.id, d.honorary, d.mentor, d.newsletter, now()
from (values
  ('Amara', 'Vorsitz', 'vorsitz@kgk.test', '+49 171 3920001', '1985-03-12', 'Musterstraße 1, 67655 Kaiserslautern', 'worker', -2, 'admitted', false, false, true),
  ('Boris', 'Schrift', 'sekretariat@kgk.test', '+49 171 3920002', '1990-07-08', 'Musterstraße 2, 67655 Kaiserslautern', 'worker', -2, 'admitted', false, false, true),
  ('Clara', 'Kasse', 'kasse@kgk.test', '+49 171 3920003', '1998-11-20', 'Musterstraße 3, 67655 Kaiserslautern', 'student', -1, 'admitted', false, false, false),
  ('David', 'Pruefer', 'pruefung@kgk.test', null, '1979-01-30', 'Musterstraße 4, 67655 Kaiserslautern', 'worker', -2, 'admitted', false, false, false),
  ('Eric', 'Sport', 'sport@kgk.test', '+49 171 3920005', '2001-05-17', 'Musterstraße 5, 67655 Kaiserslautern', 'student', -1, 'admitted', false, false, true),
  ('Lea', 'Student', 'lea@kgk.test', null, '2004-09-02', 'Musterstraße 6, 67655 Kaiserslautern', 'student', 0, 'admitted', false, true, true),
  ('Paul', 'Mitglied', 'paul@kgk.test', '+49 171 3920007', '1996-02-14', 'Musterstraße 7, 67655 Kaiserslautern', 'worker', -1, 'admitted', false, false, false),
  ('Tom', 'Alt', 'tom@kgk.test', null, '1988-12-01', 'Musterstraße 8, 67655 Kaiserslautern', 'worker', -3, 'admitted', false, false, false),
  ('Marie', 'Ehren', 'ehren@kgk.test', null, '1960-04-25', 'Musterstraße 9, 67655 Kaiserslautern', 'worker', -2, 'admitted', true, false, true),
  ('Anna', 'Antrag', 'anna@kgk.test', '+49 171 3920010', '2003-08-19', 'Musterstraße 10, 67655 Kaiserslautern', 'student', 0, 'pending', false, true, false)
) as d (first_name, last_name, email, phone, birth_date, address, category, joined, admission, honorary, mentor, newsletter)
join public.fee_categories fc on fc.code = d.category
join public.admission_statuses st on st.code = d.admission;

-- ---------------------------------------------------------------------------
-- Board mandates (running, no end date), from the start of the fiscal year
-- in which the member joined: nobody is on the board before being a member.
-- ---------------------------------------------------------------------------
insert into public.board_roles (member_id, role_id, starts_on)
select m.id, t.id, make_date(m.joined_fiscal_year, 10, 1)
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
select m.id, d.fiscal_year, pm.id, d.amount, d.paid_on, ps.id,
  format('Mitgliedsbeitrag %s/%s %s %s', d.fiscal_year, lpad(((d.fiscal_year + 1) % 100)::text, 2, '0'), m.first_name, m.last_name)
from (
  -- "year": relative to this year. "day": days after 1 October of that year;
  -- a payment of this year is never dated after today.
  select v.email, public.current_fiscal_year() + v.year as fiscal_year, v.method, v.amount,
    least(make_date(public.current_fiscal_year() + v.year, 10, 1) + v.day, current_date) as paid_on,
    v.state
  from (values
    ('vorsitz@kgk.test', -2, 'bank_transfer', 30.00, 19, 'confirmed'),
    ('vorsitz@kgk.test', -1, 'bank_transfer', 30.00, 14, 'confirmed'),
    ('vorsitz@kgk.test', 0, 'paypal', 30.00, 9, 'confirmed'),
    ('sekretariat@kgk.test', -2, 'bank_transfer', 30.00, 32, 'confirmed'),
    ('sekretariat@kgk.test', -1, 'bank_transfer', 30.00, 35, 'confirmed'),
    ('sekretariat@kgk.test', 0, 'bank_transfer', 30.00, 33, 'confirmed'),
    ('kasse@kgk.test', -1, 'paypal', 25.00, 29, 'confirmed'),
    ('kasse@kgk.test', 0, 'paypal', 25.00, 27, 'confirmed'),
    ('pruefung@kgk.test', -2, 'bank_transfer', 30.00, 61, 'confirmed'),
    ('pruefung@kgk.test', -1, 'bank_transfer', 30.00, 61, 'confirmed'),
    ('pruefung@kgk.test', 0, 'bank_transfer', 30.00, 61, 'confirmed'),
    ('sport@kgk.test', -1, 'paypal', 25.00, 42, 'confirmed'),
    ('sport@kgk.test', 0, 'bank_transfer', 25.00, 70, 'declared'),
    ('lea@kgk.test', 0, 'paypal', 25.00, 50, 'confirmed'),
    ('tom@kgk.test', -3, 'bank_transfer', 30.00, 24, 'confirmed')
  ) as v (email, year, method, amount, day, state)
) as d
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
  -- "day": days from today; "start"/"end": local time in Kaiserslautern.
  ((current_date + d.day) + d.start_time) at time zone 'Europe/Berlin',
  ((current_date + d.day) + d.end_time) at time zone 'Europe/Berlin',
  d.is_public, d.capacity, s.id
from (values
  ('sport', 'Fußballturnier', 'Tournoi de football', 'Football tournament',
    'Offenes Turnier für alle, Mannschaften werden vor Ort gebildet.', 'Sportplatz Uni-Ost',
    24, time '14:00', time '18:00', true, 40, 'published'),
  ('culture', 'Kulturabend mit Essen', 'Soirée culturelle avec repas', 'Cultural evening with dinner',
    'Musik, Tanz und Spezialitäten aus Kamerun. Nur für Mitglieder.', 'Gemeindesaal Kaiserslautern',
    45, time '18:00', time '23:00', false, 80, 'published'),
  ('career', 'Workshop Bewerbung in Deutschland', 'Atelier candidature en Allemagne', 'Workshop: applying for jobs in Germany',
    'Lebenslauf, Anschreiben und Vorstellungsgespräch.', 'Online',
    59, time '10:00', time '12:00', true, null, 'draft')
) as d (category, title_de, title_fr, title_en, description_de, location, day, start_time, end_time, is_public, capacity, status)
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

-- ---------------------------------------------------------------------------
-- Volunteering (card #129): two tasks to come, one past with recorded hours.
-- ---------------------------------------------------------------------------
insert into public.volunteer_tasks (id, event_id, title_de, title_fr, title_en, note, location, starts_at, ends_at, needed)
select v.id::uuid,
  (select id from public.events where title_de = v.event_title),
  v.title_de, v.title_fr, v.title_en, v.note, v.location,
  ((current_date + v.day) + v.start_time) at time zone 'Europe/Berlin',
  ((current_date + v.day) + v.end_time) at time zone 'Europe/Berlin',
  v.needed
from (values
  ('90000000-0000-0000-0000-000000000001', 'Kulturabend mit Essen', 'Aufbau Kulturabend', 'Montage de la soirée culturelle',
    'Setting up the cultural evening', 'Tische und Stühle stellen. Bitte bequeme Kleidung.', 'Gemeindesaal Kaiserslautern',
    45, time '14:00', time '17:30', 4),
  ('90000000-0000-0000-0000-000000000002', null, 'Begrüßung der Neuen am Semesterbeginn', 'Accueil des nouveaux à la rentrée',
    null, null, 'Mensa TU Kaiserslautern', 30, time '11:00', time '13:00', 2),
  ('90000000-0000-0000-0000-000000000003', null, 'Infostand Sommerfest', 'Stand d’information fête d’été',
    null, null, 'Stadtpark', -40, time '10:00', time '14:00', 3)
) as v (id, event_title, title_de, title_fr, title_en, note, location, day, start_time, end_time, needed);

insert into public.volunteer_signups (task_id, member_id, hours)
select v.task_id::uuid, m.id, v.hours
from (values
  ('90000000-0000-0000-0000-000000000001', 'sport@kgk.test', null::numeric),
  ('90000000-0000-0000-0000-000000000003', 'lea@kgk.test', 4.0),
  ('90000000-0000-0000-0000-000000000003', 'sport@kgk.test', 3.5)
) as v (task_id, email, hours)
join public.members m on m.email = v.email;
