# Import of the member register (card #96)

One-time import of the list the secretary kept so far. Goal: every member of the list is in the platform.

> The file holds personal data. Never commit it (this repository is public), never send it by WhatsApp or private e-mail, and delete it after the import: see [datenschutz-vorstand.md](datenschutz-vorstand.md), section 3. Git ignores the folder `import/`: put the file there.

## 1. Prepare the file

Fill in [import-members-template.csv](import-members-template.csv) with Excel (delete the two examples) and save it as "CSV UTF-8". One row per member. The order of the columns does not matter, their names do.

| Column | Content | Required |
| --- | --- | --- |
| Vorname, Nachname | | yes |
| E-Mail | One address per member: it is also the sign-in | yes |
| Telefon | Digits, spaces, `+ ( ) - / .` | no |
| Geburtsdatum | `31.12.1990` | yes |
| Anschrift | | yes |
| Beitragsgruppe | `Studierende` or `Berufstätige` | yes |
| Mitglied seit | Date (`01.10.2024`) or fiscal year (`2024/25`) | yes |
| Ehrenmitglied | `ja` or `nein` | no (nein) |
| Bezahlte Jahre | Every paid fiscal year: `2024/25, 2025/26` | see below |
| Einwilligung am | Day on which the member agreed to the use of their data | yes |
| Newsletter | `ja` or `nein`, only `ja` if the member asked for it | no (nein) |

- **Bezahlte Jahre**: the status is computed from it. A member with two unpaid fiscal years in a row since joining is excluded (statute § 4), so a forgotten year excludes a member by mistake.
- **Einwilligung am**: a row without it is refused. Ask these members for their consent first, never make up a date.
- Members under 18 are refused: they need the consent of the guardian and use the membership form.

## 2. Try it on the local database

```bash
npm run db:start && npm run db:env
npm run members:import -- import/members.csv
```

This only checks. It prints the lines with a problem and the status every member would have. Compare these numbers with the secretary, then save:

```bash
npm run members:import -- import/members.csv --apply
```

## 3. Test database, then production

Put the URL and the secret key of the database in an env file (`.env*` files are ignored by Git). `--target` must repeat the host, so that nobody writes to the wrong database.

```bash
npm run members:import -- import/members.csv --env .env.import.local
npm run members:import -- import/members.csv --env .env.import.local --apply --target <project>.supabase.co
```

- Make a backup before production: [backup.md](backup.md).
- All or nothing: with one wrong line, nothing is saved.
- Running it again is safe: a member whose e-mail is already registered is left as they are.
- No e-mail is sent to the members.
- Afterwards, delete the file and the env file.

## What is saved

Every member is "admitted". Each paid year becomes a paid membership with the fee of today, dated on the day of the import. No payment is created: the old payments stay in the books of the treasurer.
