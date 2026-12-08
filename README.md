# KGK Digital

Web platform of the **Kamerunische Gemeinschaft in Kaiserslautern e.V.**: public website in DE · FR · EN, online membership application, member area and board area that applies the association's statutes. Built by the JustCod-KL team.

Stack: Next.js 16 (App Router), TypeScript, Tailwind CSS, next-intl, Supabase (EU), Resend, Vercel.

## Getting started

Requirement: Node.js 22.

```bash
npm install       # also installs the Git hook that blocks pushes to main
npm run dev       # http://localhost:3000 → redirects to /de
```

Languages: `/de` (default), `/fr`, `/en`. Texts live in `messages/*.json`.

## Working on the project

- Trello board "KGK Digital": sprints, cards and team rules.
- **1 card = 1 branch = 1 pull request**, never push directly to `main`.
  Branch name: `type/<card-number>-short-description` (e.g. `feat/76-formulaire-adhesion`).
- Commits: Conventional Commits (`feat: …`, `fix: …`, `chore: …`).
- Rule no. 1 of the specs: no text, amount, threshold, deadline or secret hard-coded in the code.

## References

- KGK Digital PRD and technical specifications (version of 17.11.2026).
- Folder structure: each folder has a `README.md` explaining its role.

## Local Supabase (development database)

Each developer runs their own Supabase on their machine, in Docker containers started by the Supabase CLI (installed as a dev dependency). The online test project is never used to experiment with tables.

### Requirements

- Docker, usable without `sudo` (`docker run --rm hello-world` must work)
- Linux with Docker installed via snap: create the `docker` group first:
  `sudo addgroup --system docker && sudo adduser $USER docker && sudo snap disable docker && sudo snap enable docker`, then log out and back in

### Commands

| Command | What it does |
| --- | --- |
| `npm run db:start` | Start the local Supabase (first start downloads about 2-3 GB of images) |
| `npm run db:stop` | Stop it |
| `npm run db:status` | Show the local URLs and keys |
| `npm run db:reset` | Wipe the local database and rebuild it from `supabase/migrations` and `supabase/seed` |

### Local URLs

- Studio (dashboard): http://127.0.0.1:54323
- Mailpit (test inbox, no real e-mail is sent): http://127.0.0.1:54324
- API: http://127.0.0.1:54321

### Security

- The local services listen on all network interfaces (0.0.0.0) and Studio has no password: only run them on a trusted network, and run `npm run db:stop` before joining a public Wi-Fi. A firewall like `ufw` does not help: Docker bypasses it.
- The local keys are shared defaults, identical for every Supabase user: never use them in production.

### Folders

- `supabase/config.jsonc`: local configuration
- `supabase/migrations/`: one SQL file per database change, created with `npx supabase migration new <name>`
- `supabase/seed/`: demo data only (never real member data)

### Use the local Supabase in development

```bash
npm run db:start   # start the local Supabase
npm run db:env     # write .env.development.local with the local URL and keys
npm run dev        # the app now uses your local database
```

- `npm run dev` reads `.env.development.local` first, then `.env.local`: in development the local Supabase wins.
- `npm run build` and Vercel ignore `.env.development.local`: they keep using the online test project from `.env.local` / Vercel.
- `.env.development.local` is generated, ignored by git and readable only by your user. Run `npm run db:env` again after `supabase stop --no-backup` or a CLI update.
- To go back to the online test project in development, delete `.env.development.local`.
