# Handover (card #100)

The site belongs to the association, not to the people who built it. This page
lists every account the site depends on and what must happen so that the KGK
e.V. stays in control when the JustCod-KL team leaves.

**Rules for all accounts**

- Each account belongs to the association: an address of the association
  (for example `it@` or `vorstand@` its domain), never a private address.
- **At least two admins** per service, one of them a board member, so that
  nobody locks the association out by leaving.
- Passwords, keys and recovery codes only in the **password manager of the
  association**, never in e-mails, chats, Trello or the code.
- Every admin turns on two-factor authentication in every service.

## Accounts

Fill in the last two columns at the handover and keep this table up to date.

| Service | What it holds | Plan | Owner account | Admins |
|---|---|---|---|---|
| Domain registrar | the domain of the site and its DNS records | paid (yearly) | _to fill_ | _to fill_ |
| GitHub organisation `kgk-digital` | code, pull requests, CI, the private backup repository | free | _to fill_ | _to fill_ |
| Vercel | the site, its environment variables, the daily job | Hobby or Pro | _to fill_ | _to fill_ |
| Supabase | the database (members, payments, assemblies), sign-in accounts | free or Pro, EU region | _to fill_ | _to fill_ |
| Resend | sending e-mails from the domain | free (100 per day) | _to fill_ | _to fill_ |
| Cloudflare | Turnstile (bot check), Web Analytics | free | _to fill_ | _to fill_ |
| PayPal | the PayPal.Me link of the association | — | treasurer | treasurer, chair |
| Password manager | every key and recovery code above | — | _to fill_ | chair, treasurer, one technical admin |

Vercel Hobby is meant for personal, non-commercial projects; check with the board whether
the association needs the Pro plan or an open-source / non-profit offer.

## Handover checklist

**Before the launch**

- [ ] The association has its own e-mail address for technical accounts.
- [ ] Every service above is created on, or transferred to, an account of the
      association. Two admins each, 2FA on.
- [ ] All keys are in the password manager of the association; personal copies
      of the team are deleted.
- [ ] The workflow Deploy is set up: environment `production` with
      `DATABASE_URL` and `VERCEL_DEPLOY_HOOK` ([operations.md](operations.md),
      section 1).
- [ ] The encryption key of the backups is in the password manager
      ([backup.md](backup.md)): without it no backup can be opened.
- [ ] The placeholders of card #104 are replaced with the real data.
- [ ] The first chair and treasurer have signed in and set up their second factor
      themselves.
- [ ] The board has read [datenschutz-vorstand.md](datenschutz-vorstand.md) and
      signed the confidentiality statement.

**When the team leaves**

- [ ] The team members are removed from GitHub, Vercel, Supabase, Resend and
      Cloudflare, or kept only with the rights the board decides.
- [ ] The keys they could see are rotated ([operations.md](operations.md),
      section 2).
- [ ] Their board-area access ends: their mandates in "Ämter und Zugänge", if
      they had one.
- [ ] The Trello board is archived as GitHub issues (card #110).
- [ ] A last backup is made and restored once, to check it works.

## Where to start for a new developer

1. [README.md](../README.md): install, local database, commands.
2. [architecture.md](architecture.md): how the parts fit together, who may do what.
3. [operations.md](operations.md): deploy, migrations, board tasks, incidents.
4. The `README.md` of each folder, then the tests: they describe the rules of the
   statute better than any document.

The product requirements (PRD) and the technical specifications of 17.11.2026
are the reference for what the site must do.
