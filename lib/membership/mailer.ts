import "server-only";
import { getBoardEmail, getEmailSender, emailLog } from "@/adapters/email";
import type { EmailLocale } from "@/adapters/email/types";
import type { ApplicationMailer } from "@/domain/membership/submit";
import { sendEmail } from "@/services/email/sendEmail";

const logError = (message: string, error: unknown) =>
  console.error(message, error instanceof Error ? error.message : error);

// E-mails of the membership application (cards #77 and #119), written to
// email_log. `locale` is the language of the form, `origin` the address of
// this site (for the sign-in link).
export function createApplicationMailer(locale: EmailLocale, origin: string): ApplicationMailer {
  const deps = { sender: getEmailSender(), log: emailLog, logError };

  return {
    async applicationReceived(application) {
      // To the applicant, in the language of the form.
      await sendEmail(
        { template: "application-received", to: application.email, locale, data: { firstName: application.firstName } },
        deps,
      );
      // To the board, in German: only who applied, the rest is in the register.
      const board = await getBoardEmail("admission");
      if (!board) {
        console.info("[email] site.admission_email and site.contact_email are not set: board not told of a new application");
        return;
      }
      await sendEmail(
        {
          template: "application-received-board",
          to: board,
          locale: "de",
          data: { fullName: `${application.firstName} ${application.lastName}`, feeCategory: application.feeCategory },
        },
        deps,
      );
    },

    // Only to the owner of the address: the form tells strangers nothing.
    async emailAlreadyKnown(email) {
      await sendEmail(
        { template: "application-already-known", to: email, locale, data: { signInUrl: `${origin}/${locale}/anmelden` } },
        deps,
      );
    },
  };
}
