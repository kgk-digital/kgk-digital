# tests/e2e

End-to-end tests with Playwright (card #78): the journeys of the prototype in a
real browser, with an accessibility check (axe, WCAG 2.1 A and AA) on every page
they visit.

| File | Journey |
| --- | --- |
| `membership.e2e.ts` | Apply in 4 steps (adult); a minor is stopped at step 1 |
| `guest-signup.e2e.ts` | Sign up for a public event as a guest, until it is full |
| `language.e2e.ts` | Switch DE / FR / EN, the choice is kept one year |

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

The tests write to the local database (applications, an event with 2 places)
and delete what they created at the end. `tests/e2e/support/db.ts` refuses to
run against anything else than `localhost` / `127.0.0.1`.

In the CI, the job "End-to-end tests" runs them on every pull request; when it
fails, the report with screenshots and traces is attached to the run.
