import { Button, Hr, Section, render } from "@react-email/components";
import { createTranslator } from "next-intl";
import type { ReactElement } from "react";
import { emailLocales, type EmailLocale, type EmailTemplate } from "../adapters/email/types";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { EmailLayout, Fields, Paragraph, buttonStyle } from "./Layout";

// The data each template needs (card #67, specs § 7).
export type EmailData = {
  // To the applicant, in the language of the form.
  "application-received": { firstName: string };
  // To the secretary: only who applied. The rest of the application stays in
  // the register, behind the sign-in (data minimisation, GDPR Art. 5).
  "application-received-board": {
    fullName: string;
    feeCategory: "student" | "worker";
  };
  // Someone applied with an address that is already known: told only to the
  // owner of the address, so the form tells strangers nothing (GDPR).
  "application-already-known": { signInUrl: string };
  // Decision of the assembly, to the applicant (card #85).
  "application-decided": { firstName: string; admitted: boolean; signInUrl: string };
  // To every member (card #90). In the member's language when it is known
  // (card #125; German too when the agenda is missing in it). Otherwise German,
  // then French and English when the board has written the agenda in them.
  "assembly-invitation": {
    firstName: string;
    languageKnown?: boolean;
    title: { de: string; fr: string | null; en: string | null };
    agenda: { de: string; fr: string | null; en: string | null };
    location: string;
    heldAt: string; // timestamp
  };
  // Before the due date, to members who have not paid (card #47). In the
  // member's language, or in German, French and English when it is not known.
  "fee-reminder": {
    firstName: string;
    languageKnown?: boolean;
    fiscalYear: number;
    amount: number; // euros
    dueDate: string; // YYYY-MM-DD
    siteUrl: string; // https://... without language
  };
  // The treasurer confirmed or rejected a reported payment (card #47, #87).
  "payment-decided": {
    firstName: string;
    languageKnown?: boolean;
    confirmed: boolean;
    fiscalYear: number;
    amount: number; // euros
    siteUrl: string;
  };
  // Contact form or mentoring request, to the board. Reply-to = the sender.
  "contact-received": {
    kind: "contact" | "mentoring";
    name: string;
    email: string;
    topic?: string; // translated label of the topic (contact form)
    arrivalDate?: string; // YYYY-MM-DD (mentoring request), may be empty
    message: string;
  };
  // Last e-mail to a member whose data was erased on request (card #124,
  // GDPR Art. 12 (3) and 17). In the language the board chose.
  "member-erased": { firstName: string; requestReceivedOn: string };
  // Guest sign-up for a public event (card #72), in the language of the form.
  "event-registration": {
    name: string;
    title: string; // in the language of the e-mail
    startsAt: string; // timestamp
    place: string;
    eventUrl: string;
    contactUrl: string;
  };
};

export type RenderedEmail = { subject: string; html: string; text: string };

const messages = { de, fr, en };

export async function renderEmail<T extends EmailTemplate>(
  template: T,
  locale: EmailLocale,
  data: EmailData[T],
): Promise<RenderedEmail> {
  // Keys are checked by the tests (every template rendered in every language)
  // and by `npm run check:i18n`, so a plain signature is enough here.
  const translator = (language: EmailLocale) =>
    createTranslator({ locale: language, messages: messages[language], namespace: "Emails" }) as unknown as Translator;
  const t = translator(locale);
  const { subject, preview, body } =
    template === "assembly-invitation"
      ? buildInvitation(data as EmailData["assembly-invitation"], locale, translator)
      : template === "fee-reminder"
        ? buildFeeReminder(data as EmailData["fee-reminder"], locale, translator)
        : template === "payment-decided"
          ? buildPaymentDecided(data as EmailData["payment-decided"], locale, translator)
          : build(template, data, t, locale);
  const element = (
    <EmailLayout lang={locale} preview={preview} footer={t("footer")}>
      {body}
    </EmailLayout>
  );
  return { subject, html: await render(element), text: await render(element, { plainText: true }) };
}

type Translator = (key: string, values?: Record<string, string>) => string;
type Built = { subject: string; preview: string; body: ReactElement };

// Everybody must be able to read the agenda (statute § 6.1 e): one language
// when the member chose it and the agenda exists in it, otherwise several.
function buildInvitation(
  { firstName, languageKnown, title, agenda, location, heldAt }: EmailData["assembly-invitation"],
  locale: EmailLocale,
  translator: (language: EmailLocale) => Translator,
): Built {
  const wanted = languageKnown ? [locale, "de" as const] : [locale, ...emailLocales];
  const available = [...new Set(wanted)].filter((language) => language === "de" || agenda[language]);
  const languages = languageKnown && agenda[locale] ? [locale] : available;
  const when = (language: EmailLocale, dateStyle: "full" | "long", timeStyle?: "short") =>
    new Intl.DateTimeFormat(language, { dateStyle, timeStyle, timeZone: "Europe/Berlin" }).format(new Date(heldAt));
  const t = translator(locale);

  return {
    subject: t("assemblyInvitation.subject", { date: when(locale, "long") }),
    preview: t("assemblyInvitation.preview", { title: title[locale] ?? title.de }),
    body: (
      <>
        {languages.map((language, index) => {
          const tr = translator(language);
          return (
            <Section key={language} lang={language}>
              {index > 0 && <Hr style={{ margin: "20px 0" }} />}
              <Paragraph>{tr("assemblyInvitation.greeting", { firstName })}</Paragraph>
              <Paragraph>{tr("assemblyInvitation.text", { title: title[language] ?? title.de })}</Paragraph>
              <Fields
                rows={[
                  [tr("assemblyInvitation.when"), when(language, "full", "short")],
                  [tr("assemblyInvitation.where"), location],
                  [tr("assemblyInvitation.agenda"), `\n${agenda[language] ?? agenda.de}`],
                ]}
              />
              <Paragraph>{tr("assemblyInvitation.proxy")}</Paragraph>
              <Paragraph>{tr("signature")}</Paragraph>
            </Section>
          );
        })}
      </>
    ),
  };
}

// "2026/27", as everywhere on the site.
const fiscalYearLabel = (year: number) => `${year}/${String(year + 1).slice(-2)}`;
const euros = (language: EmailLocale, amount: number) =>
  new Intl.NumberFormat(language, { style: "currency", currency: "EUR" }).format(amount);
const day = (language: EmailLocale, date: string) =>
  new Intl.DateTimeFormat(language, { dateStyle: "long", timeZone: "Europe/Berlin" }).format(new Date(`${date}T12:00:00Z`));

// The member's language when it is known (card #125), otherwise the same text
// in every language, the language of the e-mail first.
function inLanguages(
  locale: EmailLocale,
  languageKnown: boolean | undefined,
  translator: (language: EmailLocale) => Translator,
  section: (t: Translator, language: EmailLocale) => ReactElement,
): ReactElement {
  const languages = languageKnown ? [locale] : [...new Set([locale, ...emailLocales])];
  return (
    <>
      {languages.map((language, index) => (
        <Section key={language} lang={language}>
          {index > 0 && <Hr style={{ margin: "20px 0" }} />}
          {section(translator(language), language)}
        </Section>
      ))}
    </>
  );
}

function buildFeeReminder(
  { firstName, languageKnown, fiscalYear, amount, dueDate, siteUrl }: EmailData["fee-reminder"],
  locale: EmailLocale,
  translator: (language: EmailLocale) => Translator,
): Built {
  const t = translator(locale);
  const year = fiscalYearLabel(fiscalYear);
  return {
    subject: t("feeReminder.subject", { year }),
    preview: t("feeReminder.preview", { date: day(locale, dueDate) }),
    body: inLanguages(locale, languageKnown, translator, (tr, language) => (
      <>
        <Paragraph>{tr("feeReminder.greeting", { firstName })}</Paragraph>
        <Paragraph>
          {tr("feeReminder.text", { year, amount: euros(language, amount), date: day(language, dueDate) })}
        </Paragraph>
        <Paragraph>{tr("feeReminder.vote")}</Paragraph>
        <Section style={{ margin: "20px 0" }}>
          <Button href={`${siteUrl}/${language}/mitglied/beitrag`} style={buttonStyle}>
            {tr("feeReminder.button")}
          </Button>
        </Section>
        <Paragraph>{tr("feeReminder.alreadyPaid")}</Paragraph>
        <Paragraph>{tr("signature")}</Paragraph>
      </>
    )),
  };
}

function buildPaymentDecided(
  { firstName, languageKnown, confirmed, fiscalYear, amount, siteUrl }: EmailData["payment-decided"],
  locale: EmailLocale,
  translator: (language: EmailLocale) => Translator,
): Built {
  const t = translator(locale);
  const year = fiscalYearLabel(fiscalYear);
  const decision = confirmed ? "confirmed" : "rejected";
  return {
    subject: t(`paymentDecided.${decision}.subject`, { year }),
    preview: t(`paymentDecided.${decision}.preview`),
    body: inLanguages(locale, languageKnown, translator, (tr, language) => (
      <>
        <Paragraph>{tr("paymentDecided.greeting", { firstName })}</Paragraph>
        <Paragraph>{tr(`paymentDecided.${decision}.text`, { year, amount: euros(language, amount) })}</Paragraph>
        <Section style={{ margin: "20px 0" }}>
          <Button href={`${siteUrl}/${language}/mitglied/beitrag`} style={buttonStyle}>
            {tr("paymentDecided.button")}
          </Button>
        </Section>
        <Paragraph>{tr("signature")}</Paragraph>
      </>
    )),
  };
}

function build(
  template: Exclude<EmailTemplate, "assembly-invitation" | "fee-reminder" | "payment-decided">,
  data: EmailData[EmailTemplate],
  t: Translator,
  locale: EmailLocale,
): Built {
  switch (template) {
    case "application-received": {
      const { firstName } = data as EmailData["application-received"];
      return {
        subject: t("applicationReceived.subject"),
        preview: t("applicationReceived.preview"),
        body: (
          <>
            <Paragraph>{t("applicationReceived.greeting", { firstName })}</Paragraph>
            <Paragraph>{t("applicationReceived.received")}</Paragraph>
            <Paragraph>{t("applicationReceived.next")}</Paragraph>
            <Paragraph>{t("signature")}</Paragraph>
          </>
        ),
      };
    }

    case "application-received-board": {
      const d = data as EmailData["application-received-board"];
      return {
        subject: t("applicationReceivedBoard.subject", { name: d.fullName }),
        preview: t("applicationReceivedBoard.preview"),
        body: (
          <>
            <Paragraph>{t("applicationReceivedBoard.intro")}</Paragraph>
            <Fields
              rows={[
                [t("fields.name"), d.fullName],
                [t("fields.feeCategory"), t(`feeCategories.${d.feeCategory}`)],
              ]}
            />
            <Paragraph>{t("applicationReceivedBoard.next")}</Paragraph>
          </>
        ),
      };
    }

    case "application-already-known": {
      const { signInUrl } = data as EmailData["application-already-known"];
      return {
        subject: t("applicationAlreadyKnown.subject"),
        preview: t("applicationAlreadyKnown.preview"),
        body: (
          <>
            <Paragraph>{t("applicationAlreadyKnown.text")}</Paragraph>
            <Section style={{ margin: "20px 0" }}>
              <Button href={signInUrl} style={buttonStyle}>
                {t("applicationAlreadyKnown.button")}
              </Button>
            </Section>
            <Paragraph>{t("applicationAlreadyKnown.notYou")}</Paragraph>
            <Paragraph>{t("signature")}</Paragraph>
          </>
        ),
      };
    }

    case "application-decided": {
      const { firstName, admitted, signInUrl } = data as EmailData["application-decided"];
      const decision = admitted ? "admitted" : "rejected";
      return {
        subject: t(`applicationDecided.${decision}.subject`),
        preview: t(`applicationDecided.${decision}.preview`),
        body: (
          <>
            <Paragraph>{t("applicationDecided.greeting", { firstName })}</Paragraph>
            <Paragraph>{t(`applicationDecided.${decision}.text`)}</Paragraph>
            <Paragraph>{t(`applicationDecided.${decision}.next`)}</Paragraph>
            {admitted && (
              <Section style={{ margin: "20px 0" }}>
                <Button href={signInUrl} style={buttonStyle}>
                  {t("applicationDecided.button")}
                </Button>
              </Section>
            )}
            <Paragraph>{t("signature")}</Paragraph>
          </>
        ),
      };
    }

    case "contact-received": {
      const d = data as EmailData["contact-received"];
      const rows: [string, string][] = [
        [t("fields.name"), d.name],
        [t("fields.email"), d.email],
      ];
      if (d.kind === "contact" && d.topic) rows.push([t("fields.topic"), d.topic]);
      if (d.kind === "mentoring") rows.push([t("fields.arrivalDate"), d.arrivalDate || t("notGiven")]);
      rows.push([t("fields.message"), d.message]);
      return {
        subject: t(`contactReceived.subject.${d.kind}`, { name: d.name }),
        preview: t("contactReceived.preview"),
        body: (
          <>
            <Paragraph>{t(`contactReceived.intro.${d.kind}`)}</Paragraph>
            <Fields rows={rows} />
            <Paragraph>{t("contactReceived.reply")}</Paragraph>
          </>
        ),
      };
    }

    case "member-erased": {
      const { firstName, requestReceivedOn } = data as EmailData["member-erased"];
      const received = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(
        new Date(`${requestReceivedOn}T00:00:00Z`),
      );
      return {
        subject: t("memberErased.subject"),
        preview: t("memberErased.preview"),
        body: (
          <>
            <Paragraph>{t("memberErased.greeting", { firstName })}</Paragraph>
            <Paragraph>{t("memberErased.text", { date: received })}</Paragraph>
            <Paragraph>{t("memberErased.kept")}</Paragraph>
            <Paragraph>{t("memberErased.last")}</Paragraph>
            <Paragraph>{t("signature")}</Paragraph>
          </>
        ),
      };
    }
    case "event-registration": {
      const d = data as EmailData["event-registration"];
      // Always the time in Kaiserslautern, whatever the reader's time zone.
      const when = new Intl.DateTimeFormat(locale, {
        dateStyle: "full",
        timeStyle: "short",
        timeZone: "Europe/Berlin",
      }).format(new Date(d.startsAt));
      return {
        subject: t("eventRegistration.subject", { title: d.title }),
        preview: t("eventRegistration.preview"),
        body: (
          <>
            <Paragraph>{t("eventRegistration.greeting", { name: d.name })}</Paragraph>
            <Paragraph>{t("eventRegistration.text", { title: d.title })}</Paragraph>
            <Fields
              rows={[
                [t("eventRegistration.when"), when],
                [t("eventRegistration.where"), d.place],
              ]}
            />
            <Section style={{ margin: "20px 0" }}>
              <Button href={d.eventUrl} style={buttonStyle}>
                {t("eventRegistration.button")}
              </Button>
            </Section>
            <Paragraph>{t("eventRegistration.cancel", { contactUrl: d.contactUrl })}</Paragraph>
            <Paragraph>{t("eventRegistration.privacy")}</Paragraph>
            <Paragraph>{t("signature")}</Paragraph>
          </>
        ),
      };
    }
  }
}
