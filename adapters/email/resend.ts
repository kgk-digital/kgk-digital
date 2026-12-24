import "server-only";
import { Resend } from "resend";
import type { EmailSender } from "./types";

// Resend implementation (specs § 7: sending domain in the Ireland region).
// `from` is EMAIL_FROM, e.g. "KGK e.V. <noreply@mail.kgk-ev.com>": its domain must
// be verified at Resend (SPF, DKIM, DMARC), otherwise Resend refuses the e-mail.
export function createResendSender(apiKey: string, from: string): EmailSender {
  const resend = new Resend(apiKey);

  return {
    async send({ to, subject, html, text, replyTo }) {
      const { data, error } = await resend.emails.send({ from, to, subject, html, text, replyTo });
      // Only the error name and message: never the e-mail (personal data).
      if (error) throw new Error(`Resend refused the e-mail: ${error.name} ${error.message}`);
      return { providerId: data?.id ?? null };
    },
  };
}
