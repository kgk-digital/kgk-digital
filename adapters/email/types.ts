// E-mail adapter (card #67, specs § 7). The rest of the code only knows this
// interface: changing provider (Resend today) only means a new implementation.

export const emailLocales = ["de", "fr", "en"] as const;
export type EmailLocale = (typeof emailLocales)[number];

// Template names, as in the specs § 7 and in the column email_log.template.
export type EmailTemplate =
  | "application-received"
  | "application-received-board"
  | "application-already-known"
  | "application-decided"
  | "assembly-invitation"
  | "contact-received"
  | "event-registration"
  | "fee-reminder"
  | "payment-decided"
  | "member-erased";

export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string; // plain text version: read by some clients and spam filters
  replyTo?: string;
};

export type EmailSender = {
  // Returns the id given by the provider (to find the e-mail in its dashboard).
  // Throws when the provider refuses the e-mail.
  send(message: EmailMessage): Promise<{ providerId: string | null }>;
};

// One line per e-mail in email_log (specs § 5): template, recipient, locale,
// status, provider_id, sent_at. Never the body (no personal data in logs).
export type EmailLogEntry = {
  template: EmailTemplate;
  recipient: string;
  locale: EmailLocale;
  status: "sent" | "failed";
  providerId: string | null;
  sentAt: Date;
};

export type EmailLog = {
  record(entry: EmailLogEntry): Promise<void>;
};
