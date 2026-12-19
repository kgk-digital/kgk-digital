import "server-only";
import type { ApplicationMailer } from "@/domain/membership/submit";

// E-mails of the membership application (card #77, template
// application-received, specs § e-mails).
// TODO(#67): send them through the EmailSender adapter (Resend + React Email,
// logged in email_log) once card #67 is merged:
//   - applicationReceived: to the applicant (in the language of the form)
//     and to the secretary;
//   - emailAlreadyKnown: to that address only ("you already applied or are a
//     member, sign in or contact us"), so the form tells strangers nothing.
// Until then no e-mail is sent; the board sees new applications in the
// register (card #86).
export const pendingApplicationMailer: ApplicationMailer = {
  async applicationReceived() {},
  async emailAlreadyKnown() {},
};
