# tests/e2e

End-to-end tests with Playwright (card #78): the journeys of the prototype in a
real browser, with an accessibility check (axe, WCAG 2.1 A and AA) on every page
they visit.

| File | Journey |
| --- | --- |
| `membership.e2e.ts` | Apply in 4 steps (adult); a minor is stopped at step 1 |
| `guest-signup.e2e.ts` | Sign up for a public event as a guest, until it is full |
| `language.e2e.ts` | Switch DE / FR / EN, the choice is kept one year |
| `payment.e2e.ts` | A member reports a payment, the treasurer confirms it, the fee shows as paid |
| `access.e2e.ts` | Who may see and change what: member, board member, auditor, treasurer (Row Level Security) |
| `assembly.e2e.ts` | The chair plans an assembly, invites, records attendance with a proxy, gets the voters |
| `accessibility.e2e.ts` | axe report of every page: public pages (DE, FR, EN), member area, board area |
| `robots.e2e.ts` | `/robots.txt` keeps search engines out of the member and board areas; unknown files answer 404 |

Files end in `.e2e.ts`, not `.spec.ts`: Vitest runs every `*.spec.ts`.

## Run them locally

```bash
npm run db:start            # local Supabase (Docker)
npm run db:env              # writes the local keys to .env.development.local
npx playwright install chromium   # once
npm run test:e2e
```

Playwright starts `npm run dev` itself, or uses the dev server already running
on port 3000. Useful options: `npm run test:e2e -- --ui` (step by step),
`npm run test:e2e -- --headed` (browser visible).

`assembly.e2e.ts` plans the assembly 2 hours later on the same day (attendance
opens on the day of the assembly): after 22:00 (Berlin) it is skipped.

## Lighthouse

`npm run lighthouse` checks the public pages on a mobile profile: performance,
accessibility, best practices and SEO must each reach 90. Only against a
production build (`next dev` is slow on purpose):

```bash
cp .env.development.local .env.production.local   # local Supabase for the build
npm run build && npm start                         # in one terminal
npm run lighthouse                                 # in another
```

Reports: `lighthouse-reports/*.html`. The CI runs the same check after the
end-to-end tests.

## Signed-in journeys

`support/auth.ts` creates the people of a test (made-up names on `kgk.test`,
board mandates if needed) and deletes them at the end. Nobody types a password:
the sign-in link is made with the secret key of the local Supabase, and the
6-digit code is computed from the key the 2FA page shows, like an authenticator
app (RFC 6238). The same sessions are used without the browser to check what
the API (Row Level Security) allows.

The tests write to the local database (applications, an event with 2 places)
and delete what they created at the end. `tests/e2e/support/db.ts` refuses to
run against anything else than `localhost` / `127.0.0.1`.

In the CI, the job "End-to-end tests" runs them on every pull request; when it
fails, the report with screenshots and traces is attached to the run.
