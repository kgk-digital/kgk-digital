# Architecture (card #100)

How KGK Digital is built, for the people who take it over. The details of each
part are in the `README.md` of its folder.

## Overview

```
Browser ──► Vercel (Next.js 16)
              │  pages, Server Actions, /api/cron/*
              ├──► Supabase (EU): PostgreSQL + Auth (+ pg_cron)
              ├──► Resend: e-mails (sign-in links come from Supabase Auth)
              └──► Cloudflare: Turnstile (bot check), Web Analytics (no cookies)
GitHub: code, pull requests, CI (Actions). A private repository runs the backups.
```

The browser never talks to Supabase directly: every read and write goes through
the Next.js server, with the session of the person (cookies) or, for the few
things nobody may do themselves, with the secret key.

## Folders

| Folder | Role |
|---|---|
| `app/[locale]/` | Pages and Server Actions. `(public)` website, `mitglied` member area, `vorstand` board area. |
| `domain/` | Pure rules of the statute (status, voting right, quorum, deadlines) and their schemas. No database, no network. |
| `services/` | Use cases (membership, fees, assemblies, public forms) built from `domain/` and `adapters/`. |
| `lib/` | Technical helpers: environment variables, Supabase clients, cached reads, settings. |
| `adapters/` | External services behind an interface: e-mail (Resend), payment (bank transfer, PayPal.Me). |
| `emails/` | E-mail templates (React Email), in DE, FR and EN. |
| `messages/` | All texts of the site in `de.json`, `fr.json`, `en.json` (next-intl). |
| `supabase/migrations/` | One SQL file per change of the database: tables, Row Level Security, functions, scheduled jobs. |
| `supabase/tests/` | pgTAP tests of the rights and functions of the database. |
| `supabase/seed/` | Demo data for development only. |
| `tests/e2e/` | Playwright journeys, accessibility (axe) and robots.txt. |
| `scripts/` | Member import, Lighthouse, backup and restore. |

## Rules that hold everywhere

- **Nothing hard-coded** (specs, rule no. 1): amounts, deadlines, thresholds and
  texts live in the tables `rules` and `settings` or in `messages/*.json`.
  Rules of the statute keep their history (`effective_from`).
- **The database decides who may do what.** Row Level Security on every table;
  changes that need several checks go through `security definer` functions with
  `set search_path = ''`. A page also checks the rights, but never relies on that
  alone.
- **Second factor for the board.** Every board right needs a session with the
  6-digit code (`aal2`). `proxy.ts` sends a board member to `/zwei-faktor`
  first; the functions `has_board_access()` and `has_board_role()` check it again
  in the database.
- **Three languages.** URLs start with `/de`, `/fr` or `/en`; the choice is kept
  in the `NEXT_LOCALE` cookie for one year. German is the reference text.

## Sign-in

1. The member types the e-mail on `/anmelden`. Only members get a link; the
   answer is the same for unknown addresses.
2. Supabase Auth sends the link; `/auth/confirm` checks it and writes the session.
3. Board members (and members who set it up) give the 6-digit code of their
   authenticator app on `/zwei-faktor`. The chair or the vice-chair can reset a
   lost second factor on "Ämter und Zugänge".

There are no passwords.

## Who may do what

| Right | Roles |
|---|---|
| See the member register, export it | whole board (2FA) |
| Phone and address of members | chair, secretary general, treasurer |
| Change member data, decide on applications, invite to assemblies, record attendance | chair, secretary general |
| Confirm payments, fee and payment settings | treasurer, chair |
| See payments | treasurer, chair, auditors |
| Create and change activities, remove guests | whole board |
| Appoint and end mandates, reset a second factor | chair (and vice-chair for 2FA) |
| Own data, own fee, own registrations | every member |

The pgTAP tests (`supabase/tests/rls.test.sql` and others) and
`tests/e2e/access.e2e.ts` check these rights.

## Data and caching

- Public pages (calendar, fees, statute) read with the publishable key and are
  cached by Next.js (`"use cache"`, tags `events`, `settings`). A change in the
  board area clears the tag, so the public page shows it at once.
- Member and board pages are rendered per request with the session.

## E-mails

- Sign-in links: Supabase Auth (SMTP of the Supabase project).
- Everything else: Resend, through `adapters/email`. Each e-mail is written to
  `email_log` (template, recipient, status). Without `RESEND_API_KEY` nothing is
  sent (development, previews).
- Group e-mails (assembly invitations) go through `email_queue`: at most 80 per
  day (free plan of Resend). `/api/cron/email-queue` sends the rest every
  morning (Vercel Cron, `vercel.json`, protected by `CRON_SECRET`).

## Scheduled jobs

| Job | Where | When | What |
|---|---|---|---|
| `email-queue` | Vercel Cron | daily 06:00 UTC | sends the group e-mails left over |
| `delete-expired-form-data` | pg_cron | daily 03:17 | deletes contact messages older than 3 years and the counters of the public forms older than a day |
| `delete-past-guest-registrations` | pg_cron | daily 03:23 | deletes guests 30 days after their event, with the log of their confirmation (with #72) |
| `health`, `backup`, `restore-test` | private GitHub repository | daily / weekly / quarterly | see [backup.md](backup.md) |

## Security

- Public forms: honeypot field, Cloudflare Turnstile, limit per IP address
  (only a hash of the address is kept, and only for a day).
- HTTP headers (`lib/securityHeaders.ts`): Content Security Policy, HSTS in
  production, no framing, no camera or microphone.
- Secrets only in Vercel, Supabase and GitHub settings, never in the code. The
  CI scans every pull request for secrets.

## Tests and CI

Every pull request into `main` runs (`.github/workflows/ci.yml`):

| Job | What |
|---|---|
| Lint, types, translations, build | ESLint, TypeScript, same keys in the 3 languages, Vitest, `next build` |
| Secret scan | no key or password in the code |
| Database migrations | all migrations on an empty database, then the pgTAP tests |
| End-to-end tests | Playwright journeys against a local Supabase, then Lighthouse on a production build |
| Backup and restore | backup and restore of a test database |

After the CI is green on `main`, `.github/workflows/deploy.yml` deploys:
migrations first, then the site.

`main` is protected: no direct push, a pull request needs one approval.

## Environments

| | Database | Site |
|---|---|---|
| Local | Supabase in Docker (`npm run db:start`) | `npm run dev` |
| Preview | test project `kgk-digital-test` (Frankfurt) | Vercel preview per pull request |
| Production | production project (EU) | Vercel, domain of the association |

After a merge into `main`, the workflow **Deploy** applies the migrations to
the production database, then asks Vercel to deploy the site; see
[operations.md](operations.md).
