# Backup and monitoring of the database (card #94)

| Task | When | What it does |
|---|---|---|
| `health` | every day | asks the database for one public row. Also keeps a free Supabase project from being paused after a week without activity. |
| `backup` | every week | `pg_dump` of the production database and the receipts of expense claims, encrypted, kept 12 weeks. |
| `restore-test` | every quarter | restores the latest backup into an empty, temporary database, compares the number of rows and checks that every receipt the database lists is in the backup. |

When a task fails, the board gets an e-mail in German, and GitHub also informs the person who set up the schedule.

**In the backup:** all our tables, rules and rights, the login accounts with their second factor, the list of applied migrations, and the receipts of expense claims (bucket `receipts`, kept 10 years, § 147 AO).
**Not in the backup:** other uploaded files (there are none yet; a new bucket that must be kept goes into `BUCKETS` in `scripts/backup/storage.mjs` and into `restore.sh`), the settings of the Supabase project (e-mail templates, redirect URLs, keys), the settings of Vercel.

## Why a second, private repository

This repository is public. The files and the logs of its workflows can be opened by anyone with a GitHub account, and GitHub stops the schedules of a public repository after 60 days without activity. So the code is here, reviewed and tested by the CI, and a small **private** repository runs it. The workflow refuses to run in a public one.

## Setup (once, when production exists)

1. Create a **private** repository `kgk-digital/kgk-maintenance`. Give access only to those who may see member data.
2. Create the encryption key and keep it in the password manager of the association. **Without this key no backup can be opened.** It must never be only on GitHub.

   ```bash
   openssl rand -base64 48
   ```

3. In the private repository: Settings → Secrets and variables → Actions.

   | Secret | Value |
   |---|---|
   | `DATABASE_URL` | Supabase → Connect → **Session pooler** (the direct address needs IPv6, which GitHub does not have), with the database password. Special characters in the password must be percent-encoded. |
   | `BACKUP_ENCRYPTION_KEY` | the key of step 2 |
   | `RESEND_API_KEY` | API key of Resend, sending only |
   | `SUPABASE_SECRET_KEY` | Supabase → Settings → API Keys → a **secret** key named `backup`, to download the receipts. Delete it in Supabase when it leaks. |

   | Variable | Value |
   |---|---|
   | `SUPABASE_URL` | URL of the production project |
   | `SUPABASE_PUBLISHABLE_KEY` | its publishable key |
   | `EMAIL_FROM` | sender, on the domain verified in Resend |
   | `ALERT_EMAIL` | address of the board |

4. Add this file as `.github/workflows/maintenance.yml`:

   ```yaml
   name: Maintenance
   on:
     schedule:
       - cron: "17 5 * * *" # every day: health
       - cron: "37 2 * * 0" # every Sunday: backup
       - cron: "7 4 2 1,4,7,10 *" # 2 January, April, July, October: restore-test
     workflow_dispatch:
       inputs:
         task:
           type: choice
           options: [health, backup, restore-test]
   permissions:
     contents: read
     actions: read
   jobs:
     maintenance:
       uses: kgk-digital/kgk-digital/.github/workflows/maintenance.yml@main
       with:
         task: ${{ inputs.task || (github.event.schedule == '37 2 * * 0' && 'backup') || (github.event.schedule == '7 4 2 1,4,7,10 *' && 'restore-test') || 'health' }}
       secrets: inherit
   ```

5. Actions → Maintenance → Run workflow: start `health`, then `backup`, then `restore-test`. All three must be green. To see an alert, enter a wrong `SUPABASE_URL`, run `health`, and put the right one back.

## Restore after a loss

On Linux, macOS or WSL, with Docker, `psql`, `gpg` and Node.js 22:

1. Private repository → Actions → latest green backup → download `kgk-backup` and unzip it.
2. Create a **new, empty** Supabase project in the EU. The script refuses a database that already has tables.
3. In this repository:

   ```bash
   npm ci
   read -rs DATABASE_URL && export DATABASE_URL                     # session pooler of the new project
   read -rs BACKUP_ENCRYPTION_KEY && export BACKUP_ENCRYPTION_KEY   # from the password manager
   read -r SUPABASE_URL && export SUPABASE_URL                       # URL of the new project
   read -rs SUPABASE_SECRET_KEY && export SUPABASE_SECRET_KEY       # a secret key of the new project
   bash scripts/backup/restore.sh kgk-backup.tar.gz.gpg
   ```

4. Set up the new project again (redirect URLs, SMTP, e-mail template, second factor), and change the keys in Vercel and in the private repository.
5. Members sign in again with a new link. Check with a board account that the second factor works. If it does not, remove the factor in Supabase → Authentication, and the person sets it up again.
6. Members erased after this backup was made are back with their data: erase them again before the site goes back online (GDPR Art. 17). If the old database can still be read, its table `member_erasures` has their ids, which are the same in the backup. If not, ask the chair and the secretary general which requests they had since then.
7. Delete the downloaded file.

The receipts go back into Storage after the database. If that step fails, the database is restored but not the receipts: start again with a new project.

If the restore fails, the database is left as it was. `SHOW_ERRORS=1` shows the reason. The output can contain personal data: use it on your own computer only.
