// Writes every e-mail as an HTML file to look at in a browser:
//   EMAIL_PREVIEW_DIR=<folder> npx vitest run emails/preview
// Skipped in a normal test run.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "vitest";
import { emailLocales } from "../adapters/email/types";
import { renderEmail, type EmailData } from "./render";

const dir = process.env.EMAIL_PREVIEW_DIR;

const samples: { [T in keyof EmailData]: EmailData[T] } = {
  "application-received": { firstName: "Lea" },
  "application-received-board": {
    fullName: "Lea Mbarga",
    feeCategory: "student",
  },
  "application-already-known": { signInUrl: "https://kgk-ev.com/de/anmelden" },
  "application-decided": { firstName: "Lea", admitted: true, signInUrl: "https://kgk-ev.com/de/anmelden" },
  "assembly-invitation": {
    firstName: "Lea",
    title: { de: "Ordentliche Versammlung", fr: "Assemblée ordinaire", en: null },
    agenda: { de: "1. Begrüßung\n2. Bericht der Kasse", fr: "1. Accueil\n2. Rapport de la trésorerie", en: null },
    location: "Rathaus Kaiserslautern",
    heldAt: "2027-01-16T14:00:00Z",
  },
  "fee-reminder": {
    firstName: "Lea",
    fiscalYear: 2026,
    amount: 25,
    dueDate: "2027-02-28",
    siteUrl: "https://kgk-ev.com",
  },
  "payment-decided": { firstName: "Lea", confirmed: true, fiscalYear: 2026, amount: 30, siteUrl: "https://kgk-ev.com" },
  "contact-received": {
    kind: "contact",
    name: "Anna Mbarga",
    email: "anna@example.de",
    topic: "Veranstaltungen",
    message: "Hallo,\nwann ist der nächste Kulturabend?",
  },
  "member-erased": { firstName: "Paul", requestReceivedOn: "2026-12-20" },
  "event-registration": {
    name: "Eva Mbarga",
    title: "Fußballturnier",
    startsAt: "2027-01-16T13:00:00Z",
    place: "Sportplatz Uni-Ost",
    eventUrl: "https://kgk-ev.com/de/aktivitaeten/40000000-0000-4000-8000-000000000001",
    contactUrl: "https://kgk-ev.com/de/kontakt",
  },
};

describe.runIf(dir)("e-mail previews", () => {
  it("writes the HTML files", async () => {
    mkdirSync(dir!, { recursive: true });
    for (const template of Object.keys(samples) as (keyof EmailData)[]) {
      for (const locale of emailLocales) {
        const email = await renderEmail(template, locale, samples[template]);
        writeFileSync(join(dir!, `${template}.${locale}.html`), `<!-- ${email.subject} -->\n${email.html}`);
      }
    }
  });
});
