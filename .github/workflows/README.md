# .github/workflows

- `ci.yml`: checks of every pull request and of `main` (lint, types, translations, tests, build, migrations, secret scan, backup test).
- `deploy.yml`: after a green CI on `main`, applies the database migrations to production, then deploys the site (card #123, setup in docs/operations.md).
- `maintenance.yml`: database check, weekly backup, restore test, called from the private repository of the association (docs/backup.md).
