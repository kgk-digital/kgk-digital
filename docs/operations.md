# Operations (card #100)

Procedures for the people who run KGK Digital after the launch: the technical
admins and the board. Board tasks are done in the board area of the site; the
technical ones need access to GitHub, Vercel or Supabase (see
[handover.md](handover.md)).

## 1. Deploy a change

1. Branch from `main`, one card = one branch = one pull request.
2. The CI must be green and one other person approves.
3. Merge into `main`. The workflow **Deploy** (`.github/workflows/deploy.yml`)
   waits for the CI of `main`, applies the new migrations to the production
   database, then asks Vercel to deploy the site. Database first: code that needs
   a new column never goes live before the column exists.
   If another pull request was merged while the workflow ran, it skips the site:
   the run of that merge applies its migrations and deploys both.

A migration that is already in `main` is never renamed or changed; a correction
is a new migration. Migrations must also work with the code that is still live
for a minute: add a column first, remove the old one in a later pull request.

The run is in GitHub → Actions → Deploy. When it fails, nothing after the failed
step runs: the site stays on the previous version. Fix with a new pull request.

### Setup (once, when the production project exists)

1. **Database connection.** Supabase → production project → Connect → *Session
   pooler* (GitHub's machines have no IPv6, the direct connection does not work
   from there). Copy the URI and put the database password in it; characters
   like `@`, `:` or `/` in the password must be percent-encoded.
2. **GitHub environment.** Repository → Settings → Environments → New
   environment `production`:
   - *Deployment branches*: selected branches, `main` only.
   - *Required reviewers*: two technical admins (optional, but then every
     deployment waits for a click).
   - *Environment secrets*: `DATABASE_URL` = the URI of step 1.
3. **Vercel deploy hook.** Vercel → Project → Settings → Git → Deploy Hooks →
   create one for the branch `main`; add it as the environment secret
   `VERCEL_DEPLOY_HOOK`. Then turn off Vercel's own deployment of `main` in
   `vercel.json`, in a pull request:

   ```json
   "git": { "deploymentEnabled": { "main": false } }
   ```

   Previews of pull requests keep working.
4. Run the workflow once by hand (Actions → Deploy → Run workflow) and check the
   log: "Migrations to apply" lists every migration the first time.

Until `DATABASE_URL` exists, the workflow does nothing and says so in the log.

### By hand (if GitHub is down)

```bash
npx supabase db push --remote="<session pooler URI>" --dry-run   # what will run
npx supabase db push --remote="<session pooler URI>"
```

Then redeploy the site in Vercel (Deployments → Redeploy).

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
  - Member: the chair or the secretary general opens the member register, then
    **Daten löschen** in the row of the member. Enter the day the request
    arrived, choose the language of the last e-mail and confirm. The person must
    have an answer within one month (Art. 12 (3)). **It cannot be undone.**
    - Deleted: name, address, phone, birth date, e-mail address, login account,
      e-mails and messages of this address, sign-ups as a guest for events with
      this address, member card, directory entry, sign-ups for volunteer tasks to
      come.
    - Kept without the name: payments, attendance, hours of past volunteer
      tasks. Expense claims stay with their receipts, and a receipt can show a
      name (§ 147 AO, 10 years).
    - Somebody with a board role: end the role in **Ämter und Zugänge** first.
    - If the page says that the last e-mail was not sent, write to the address
      it shows: it is not stored anywhere any more. If it says that the login
      account is left, a developer deletes it in Supabase → Authentication.
    - Every erasure is in **Protokoll der Löschungen** (when and by whom, not
      whose data).
    - Backups still contain the data for up to 12 weeks. After a restore, repeat
      the erasures made since that backup: [backup.md](backup.md).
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
