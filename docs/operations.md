# Operations (card #100)

Procedures for the people who run KGK Digital after the launch: the technical
admins and the board. Board tasks are done in the board area of the site; the
technical ones need access to GitHub, Vercel or Supabase (see
[handover.md](handover.md)).

## 1. Deploy a change

1. Branch from `main`, one card = one branch = one pull request.
2. The CI must be green and one other person approves.
3. Merge into `main`: Vercel deploys the site to production by itself.
4. **If the pull request adds a migration** (`supabase/migrations/`), apply it to
   the production database right after the merge:

   ```bash
   npx supabase login                      # once, opens the browser
   npx supabase link --project-ref <production project ref>
   npx supabase db push --dry-run          # shows the migrations that will run
   npx supabase db push
   ```

   Check the dry run first: only the new files of the pull request must appear.
   A migration that is already in `main` is never renamed or changed; a
   correction is a new migration.

Order matters when code and database change together: a new column must exist
before the code that reads it. When in doubt, push the migration first, then
merge.

## 2. Environment variables

Set in Vercel (Project → Settings → Environment Variables), never in the code.
The list with explanations is in `.env.example`.

| Variable | Production | Preview |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | production project | test project |
| `SUPABASE_SECRET_KEY` | production project (secret) | test project |
| `RESEND_API_KEY`, `EMAIL_FROM` | yes | leave empty: no e-mails from previews |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | yes | optional |
| `CRON_SECRET` | yes (16+ random characters) | not needed |
| `NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN` | optional | empty |

After changing a `NEXT_PUBLIC_*` value, redeploy: these values are frozen into
the build.

**Rotating a key** (someone left, a key leaked): create the new key in the
service, put it in Vercel, redeploy, then delete the old key in the service.
Keys are kept only in the password manager of the association.

## 3. Board tasks (in the board area)

| Task | Page | Who |
|---|---|---|
| Fees, due date, PayPal.Me, bank details, contact e-mail | Einstellungen | treasurer, chair |
| Confirm a reported payment | Mitgliedsbeiträge | treasurer, chair |
| Decide on applications after the assembly | Mitgliedsanträge | chair, secretary general |
| Plan an assembly, invite, record attendance, voters | Versammlungen | chair, secretary general |
| Activities, participants, remove a guest | Aktivitäten verwalten | whole board |
| New board member, end of a mandate | Ämter und Zugänge | chair |
| Reset a lost second factor | Ämter und Zugänge | chair or vice-chair (never one's own) |
| Export the member register | Mitgliederregister | whole board |

### New fiscal year (1 October)

The fiscal year changes by itself on 1 October (statute § 1.4). Before that:

- Check the fees for the new year in **Einstellungen** (student, worker).
- Set the **due date** of the fees. Members who have not paid by then count as
  dormant, and after two unpaid years in a row as excluded (statute § 4).

### Changes of the statute

Rules of the statute (quorum, deadlines, minimum age...) are in the table
`rules`, each with the article and the date it applies from. After the assembly
changes the statute, a developer adds a **new row** with the new value and its
`effective_from` date, in a migration: the old value stays for the history.

## 4. Members and personal data

- **Import of the member register:** [import-members.md](import-members.md).
- **Request to see one's data:** the member sees it in "Mein Bereich"; the board
  can export it from the register.
- **Request to delete data (GDPR Art. 17):**
  - Guest of an activity: "Entfernen" next to the guest on the activity page
    (name, e-mail and the log of the confirmation e-mail are deleted).
  - Member: not possible in the site yet, members are never deleted through the
    API. A developer anonymises the row in the database after a decision of the
    board (chair or secretary general), and notes it.
- Rules for the board on personal data: [datenschutz-vorstand.md](datenschutz-vorstand.md).

## 5. E-mails

- **Sign-in links do not arrive:** check the SMTP settings and the rate limit of
  Supabase Auth (Supabase → Authentication), and the spam folder.
- **Other e-mails do not arrive:** check the domain at Resend (DNS records SPF,
  DKIM, DMARC), the `email_log` table (status `failed` and the message), and the
  free limit (100 per day).
- **Assembly invitations:** the page of the assembly shows how many are still
  waiting or failed. Failed ones: invite those members yourself.

## 6. Backups and incidents

- Backups, database check and restore: [backup.md](backup.md).
- **Site down:** Vercel → Deployments: promote the last working deployment
  ("Instant Rollback"), then look for the cause in the logs.
- **Database error after a migration:** never edit the database by hand in
  production without a written plan. Write a new migration that corrects it,
  test it locally (`npm run db:reset`, `npx supabase test db`), then push it.
- **Data leak or lost device of a board member:** reset the second factor of the
  person, end the mandate if needed, rotate the keys the person could see, and
  follow section 4 of [datenschutz-vorstand.md](datenschutz-vorstand.md)
  (report to the authority within 72 hours when required).

## 7. Local development

See the main [README.md](../README.md): Node.js 22, Docker, `npm run db:start`,
`npm run db:env`, `npm run dev`. Tests: `npm test`, `npx supabase test db`, and
once the Playwright pull requests (#65 to #67) are merged, `npm run test:e2e` and
`npm run lighthouse` (see [tests/e2e/README.md](../tests/e2e/README.md)).
