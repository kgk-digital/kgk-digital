import type { EmailLocale, EmailLog, EmailSender, EmailTemplate } from "../../adapters/email/types";
import { renderEmail, type EmailData } from "../../emails/render";

export type SendEmailDeps = {
  sender: EmailSender;
  log: EmailLog;
  // Errors that must not reach the visitor (no personal data in them).
  logError?: (message: string, error: unknown) => void;
  now?: () => Date;
};

export type SendEmailRequest<T extends EmailTemplate> = {
  template: T;
  to: string;
  locale: EmailLocale;
  data: EmailData[T];
  replyTo?: string;
};

// Renders a template in the recipient's language, sends it and writes one
// line in email_log (card #67). Never throws: the caller has usually saved
// something already (an application, a message), and a failed e-mail must
// not undo it. The result says whether the e-mail left.
export async function sendEmail<T extends EmailTemplate>(
  { template, to, locale, data, replyTo }: SendEmailRequest<T>,
  { sender, log, logError = () => {}, now = () => new Date() }: SendEmailDeps,
): Promise<"sent" | "failed"> {
  let status: "sent" | "failed" = "failed";
  let providerId: string | null = null;

  try {
    const email = await renderEmail(template, locale, data);
    ({ providerId } = await sender.send({ to, replyTo, ...email }));
    status = "sent";
  } catch (error) {
    logError(`e-mail ${template} not sent`, error);
  }

  try {
    await log.record({ template, recipient: to, locale, status, providerId, sentAt: now() });
  } catch (error) {
    logError(`e-mail ${template} not logged`, error);
  }

  return status;
}
