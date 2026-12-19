"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { emailLog, getEmailSender } from "@/adapters/email";
import { emailLocales } from "@/adapters/email/types";
import { siteUrl } from "@/lib/siteUrl";
import { decideApplication, getRecipient, type DecisionResult } from "@/lib/membership/applications";
import { sendEmail } from "@/services/email/sendEmail";

export type DecisionState = {
  status: "idle" | "invalid" | "error" | DecisionResult;
  emailFailed?: boolean; // the decision is saved, the e-mail did not leave
  name?: string;
};

const schema = z.object({
  memberId: z.uuid(),
  assemblyId: z.uuid(),
  decision: z.enum(["admitted", "rejected"]),
  locale: z.enum(emailLocales),
  name: z.string().max(200),
});

const log = (what: string, error: unknown) => console.error(what, error instanceof Error ? error.message : error);

// Records the decision of the assembly, then tells the applicant (card #85).
// The database checks the role, the second factor and the assembly.
export async function decide(_previous: DecisionState, formData: FormData): Promise<DecisionState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "invalid" };
  const { memberId, assemblyId, decision, locale, name } = parsed.data;

  let status: DecisionResult;
  try {
    status = await decideApplication(memberId, assemblyId, decision === "admitted");
  } catch (error) {
    log("application decision failed", error);
    return { status: "error" };
  }
  if (status !== "admitted" && status !== "rejected") return { status, name };

  // From here on the decision is saved: a problem with the e-mail is reported,
  // but changes nothing.
  let emailFailed = true;
  try {
    const recipient = await getRecipient(memberId);
    if (recipient) {
      const result = await sendEmail(
        {
          template: "application-decided",
          to: recipient.email,
          locale,
          data: {
            firstName: recipient.firstName,
            admitted: status === "admitted",
            signInUrl: `${await siteUrl()}/${locale}/anmelden`,
          },
        },
        { sender: getEmailSender(), log: emailLog, logError: log },
      );
      emailFailed = result === "failed";
    }
  } catch (error) {
    log("application-decided not sent", error);
  }
  refresh();
  return { status, emailFailed, name };
}
