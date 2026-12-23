# supabase/seed

Demo data for local development and previews. **Never in production.**

`npm run db:reset` loads every `*.sql` file of this folder after the migrations
(`db.seed.sql_paths` in `supabase/config.jsonc`). Reference data (statuses,
categories, board roles, rules, settings) belongs in the migrations, not here.

## Demo accounts

Sign in on http://localhost:3000/de/anmelden with one of these addresses. The
link arrives in Mailpit: http://127.0.0.1:54324. Board accounts set up an
authenticator app at their first sign-in (second factor).

| E-mail | Role | Fees |
|---|---|---|
| vorsitz@kgk.test | Chair | paid |
| sekretariat@kgk.test | Secretary | paid |
| kasse@kgk.test | Treasurer | paid |
| pruefung@kgk.test | Auditor | paid |
| sport@kgk.test | Sport | this year reported, waits for the treasurer |
| lea@kgk.test | Member | paid |
| paul@kgk.test | Member | joined last year, nothing paid: dormant, excluded once the due date in the settings has passed |
| tom@kgk.test | Member | last paid 3 years ago (excluded) |
| ehren@kgk.test | Honorary member | no fee |
| anna@kgk.test | Applicant | waits for the assembly |

The payment settings get made-up values (PayPal.Me `kgkdemo`, test IBAN), so
the payment pages can be tried. Never complete a payment with them: the
PayPal.Me name may belong to a real person. There are also three events: a
public one, one for members only and a draft.

Dates are relative to the day of `npm run db:reset`: fiscal years count from
`public.current_fiscal_year()` ("this year", "last year"), the events take
place 3 to 9 weeks later. Reset the database to move them forward.

## Rules

- Made-up people only, with addresses on the reserved domain `kgk.test`.
- Phone numbers only from +49 171 39200 00 to 99, the range the mobile operators
  reserve for films and examples (Bundesnetzagentur, "Drama Numbers").
- No fixed dates: compute them from `current_date` or
  `public.current_fiscal_year()`, so the demo still works next year.
- The pgTAP tests run after the seed. Do not add rows to `registrations`,
  `assemblies` or `attendance`: some tests count these tables in full.
