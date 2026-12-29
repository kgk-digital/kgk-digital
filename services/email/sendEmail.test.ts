import { describe, expect, it, vi } from "vitest";
import { createMemoryLog, createMemorySender } from "../../adapters/email/memory";
import { emailLocales, type EmailSender } from "../../adapters/email/types";
import { renderEmail, type EmailData } from "../../emails/render";
import { sendEmail } from "./sendEmail";

const now = () => new Date("2026-12-17T10:00:00Z");

const samples: { [T in keyof EmailData]: EmailData[T] } = {
  "application-received": { firstName: "Lea" },
  "application-received-board": {
    fullName: "Lea Mbarga",
    feeCategory: "student",
  },
  "application-already-known": { signInUrl: "https://kgk-ev.com/fr/anmelden" },
  "application-decided": { firstName: "Lea", admitted: true, signInUrl: "https://kgk-ev.com/fr/anmelden" },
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
    kind: "mentoring",
    name: "Jean Ngono",
    email: "jean@example.de",
    arrivalDate: "",
    message: "Hilfe bei der Wohnungssuche",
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

describe("renderEmail", () => {
  it("confirms the erasure with the date of the request", async () => {
    const email = await renderEmail("member-erased", "fr", samples["member-erased"]);
    expect(email.subject).toBe("Vos données ont été effacées");
    expect(email.text).toContain("20 décembre 2026");
    expect(email.text).toContain("§ 147 AO");
  });
  it("writes the fee reminder in the three languages, amount and date in each", async () => {
    const email = await renderEmail("fee-reminder", "fr", samples["fee-reminder"]);
    expect(email.subject).toBe("Rappel : cotisation 2026/27");
    expect(email.text).toMatch(/25,00\s€/); // no-break space before the euro sign
    expect(email.text).toContain("28 février 2027");
    expect(email.text).toContain("28. Februar 2027");
    expect(email.text).toContain("February 28, 2027");
    expect(email.html).toContain("https://kgk-ev.com/fr/mitglied/beitrag");
    expect(email.html).toContain("https://kgk-ev.com/de/mitglied/beitrag");
  });

  it("tells the member when the treasurer could not find the payment", async () => {
    const email = await renderEmail("payment-decided", "de", { ...samples["payment-decided"], confirmed: false });
    expect(email.subject).toBe("Ihre Zahlung für 2026/27: bitte prüfen");
    expect(email.text).toMatch(/30,00\s€/);
  });

  it("writes only the member's language when it is known", async () => {
    const reminder = await renderEmail("fee-reminder", "fr", { ...samples["fee-reminder"], languageKnown: true });
    expect(reminder.text).toContain("28 février 2027");
    expect(reminder.text).not.toContain("Februar");
    expect(reminder.html).not.toContain("https://kgk-ev.com/de/mitglied/beitrag");

    const decided = await renderEmail("payment-decided", "en", { ...samples["payment-decided"], languageKnown: true });
    expect(decided.text).not.toContain("Guten Tag");
    expect(decided.text).not.toContain("Bonjour");
  });

  it("invites in the member's language, with German when the agenda is missing in it", async () => {
    const french = await renderEmail("assembly-invitation", "fr", { ...samples["assembly-invitation"], languageKnown: true });
    expect(french.text).toContain("Accueil");
    expect(french.text).not.toContain("Begrüßung");

    // No English agenda: the German one follows, so the member can read it.
    const english = await renderEmail("assembly-invitation", "en", { ...samples["assembly-invitation"], languageKnown: true });
    expect(english.text).toContain("Begrüßung");
    expect(english.text).not.toContain("Accueil");
  });

  // Every template in every language: a missing translation key throws here.
  for (const template of Object.keys(samples) as (keyof EmailData)[]) {
    for (const locale of emailLocales) {
      it(`renders ${template} in ${locale}`, async () => {
        const email = await renderEmail(template, locale, samples[template]);
        expect(email.subject).not.toBe("");
        expect(email.subject).not.toContain("Emails.");
        expect(email.html).toContain(`lang="${locale}"`);
        expect(email.html).toContain("KGK e.V. Kaiserslautern");
        expect(email.text).not.toContain("<");
        expect(email.text).not.toContain("Emails.");
      });
    }
  }

  it("writes the data into the e-mail, in the right language", async () => {
    const fr = await renderEmail("application-received", "fr", { firstName: "Lea" });
    expect(fr.subject).toBe("Nous avons bien reçu votre demande d'adhésion");
    expect(fr.text).toContain("Bonjour Lea,");

    const board = await renderEmail("application-received-board", "de", samples["application-received-board"]);
    expect(board.subject).toBe("Neuer Mitgliedsantrag: Lea Mbarga");
    expect(board.text).toContain("Studierende und Auszubildende");

    const known = await renderEmail("application-already-known", "en", samples["application-already-known"]);
    expect(known.html).toContain('href="https://kgk-ev.com/fr/anmelden"');
  });

  it("tells an applicant the decision, with a sign-in link only when admitted", async () => {
    const data = samples["application-decided"];
    const admitted = await renderEmail("application-decided", "de", data);
    expect(admitted.subject).toBe("Willkommen bei der KGK e.V.!");
    expect(admitted.html).toContain(`href="${data.signInUrl}"`);

    const rejected = await renderEmail("application-decided", "de", { ...data, admitted: false });
    expect(rejected.text).toContain("leider nicht angenommen");
    expect(rejected.html).not.toContain(data.signInUrl);
  });

  it("invites in German and in every language with an agenda, in Kaiserslautern time", async () => {
    const data = samples["assembly-invitation"];
    const email = await renderEmail("assembly-invitation", "de", data);
    expect(email.subject).toBe("Einladung zur Mitgliederversammlung am 16. Januar 2027");
    expect(email.text).toContain("Samstag, 16. Januar 2027 um 15:00");
    expect(email.text).toContain("2. Bericht der Kasse");
    expect(email.text).toContain("2. Rapport de la trésorerie");
    expect(email.text).not.toContain("Hello Lea");

    const french = await renderEmail("assembly-invitation", "fr", data);
    expect(french.text.indexOf("Bonjour Lea")).toBeLessThan(french.text.indexOf("Guten Tag Lea"));
  });

  it("escapes what visitors type", async () => {
    const email = await renderEmail("contact-received", "de", {
      ...samples["contact-received"],
      name: "<script>alert(1)</script>",
    });
    expect(email.html).not.toContain("<script>");
  });

  it("says when a mentoring request has no arrival date", async () => {
    const email = await renderEmail("contact-received", "de", samples["contact-received"]);
    expect(email.subject).toBe("Patenschaftsanfrage von Jean Ngono");
    expect(email.text).toContain("nicht angegeben");
  });
});

describe("event-registration", () => {
  it("gives the time in Kaiserslautern and the link to the contact form", async () => {
    const email = await renderEmail("event-registration", "de", samples["event-registration"]);
    expect(email.subject).toBe("Ihre Anmeldung: Fußballturnier");
    expect(email.text).toContain("14:00");
    expect(email.text).toContain("https://kgk-ev.com/de/kontakt");
  });

  it("escapes the name typed by the guest", async () => {
    const email = await renderEmail("event-registration", "de", {
      ...samples["event-registration"],
      name: "<script>alert(1)</script>",
    });
    expect(email.html).not.toContain("<script>");
  });
});

describe("sendEmail", () => {
  it("sends the e-mail and logs it without its content", async () => {
    const sender = createMemorySender();
    const log = createMemoryLog();

    const status = await sendEmail(
      { template: "contact-received", to: "board@example.de", locale: "de", data: samples["contact-received"], replyTo: "jean@example.de" },
      { sender, log, now },
    );

    expect(status).toBe("sent");
    expect(sender.sent).toHaveLength(1);
    expect(sender.sent[0]).toMatchObject({ to: "board@example.de", replyTo: "jean@example.de" });
    expect(log.entries).toEqual([
      { template: "contact-received", recipient: "board@example.de", locale: "de", status: "sent", providerId: null, sentAt: now() },
    ]);
  });

  it("logs a failed e-mail and does not throw", async () => {
    const failing: EmailSender = { send: async () => Promise.reject(new Error("Resend down")) };
    const log = createMemoryLog();
    const logError = vi.fn();

    const status = await sendEmail(
      { template: "application-received", to: "lea@example.de", locale: "fr", data: { firstName: "Lea" } },
      { sender: failing, log, logError, now },
    );

    expect(status).toBe("failed");
    expect(log.entries[0]).toMatchObject({ status: "failed", providerId: null });
    expect(logError).toHaveBeenCalledWith("e-mail application-received not sent", expect.any(Error));
  });

  it("still reports a sent e-mail when the log fails", async () => {
    const log = { record: vi.fn().mockRejectedValue(new Error("database down")) };
    const logError = vi.fn();

    const status = await sendEmail(
      { template: "application-received", to: "lea@example.de", locale: "de", data: { firstName: "Lea" } },
      { sender: createMemorySender(), log, logError, now },
    );

    expect(status).toBe("sent");
    expect(logError).toHaveBeenCalledWith("e-mail application-received not logged", expect.any(Error));
  });
});
