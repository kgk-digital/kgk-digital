"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { emailLog, getEmailSender } from "@/adapters/email";
import { canManageFees, decidePayment, paymentRecipient } from "@/lib/fees/boardStore";
import { siteUrl } from "@/lib/siteUrl";
import { sendEmail } from "@/services/email/sendEmail";

export type DecideState = {
  status: "idle" | "confirmed" | "rejected" | "not_open" | "error";
  emailFailed?: boolean;
};

const log = (what: string, error: unknown) => console.error(what, error instanceof Error ? error.message : error);

const input = z.object({
  paymentId: z.uuid(),
  decision: z.enum(["confirmed", "rejected"]),
});

// The treasurer confirms or rejects a declared payment (card #87, specs § 8
// step 5). The database checks the role and the second factor again.
export async function decideFeePayment(_previous: DecideState, formData: FormData): Promise<DecideState> {
  const parsed = input.safeParse({ paymentId: formData.get("paymentId"), decision: formData.get("decision") });
  if (!parsed.success) return { status: "error" };

  try {
    if (!(await canManageFees())) return { status: "error" };
    const result = await decidePayment(parsed.data.paymentId, parsed.data.decision);
    if (result === "not_open") {
      refresh();
      return { status: result };
    }
    const emailFailed = !(await tellMember(parsed.data.paymentId, result === "confirmed"));
    refresh();
    return { status: result, emailFailed };
  } catch (error) {
    // Only the message: it never contains the member's data.
    console.error("payment decision failed", error instanceof Error ? error.message : error);
    return { status: "error" };
  }
}

// The member learns the decision by e-mail (card #47), in their language when
// it is known (card #125), otherwise in German, French and English.
// The decision is saved already: a problem here is only reported.
async function tellMember(paymentId: string, confirmed: boolean): Promise<boolean> {
  try {
    const recipient = await paymentRecipient(paymentId);
    if (!recipient) return true;
    const answer = await sendEmail(
      {
        template: "payment-decided",
        to: recipient.email,
        locale: recipient.locale ?? "de",
        data: {
          firstName: recipient.firstName,
          languageKnown: recipient.locale !== null,
          confirmed,
          fiscalYear: recipient.fiscalYear,
          amount: recipient.amount,
          siteUrl: await siteUrl(),
        },
      },
      { sender: getEmailSender(), log: emailLog, logError: log },
    );
    return answer === "sent";
  } catch (error) {
    log("payment-decided not sent", error);
    return false;
  }
}
