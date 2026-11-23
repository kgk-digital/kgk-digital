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
