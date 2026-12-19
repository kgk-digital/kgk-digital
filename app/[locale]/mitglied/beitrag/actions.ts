"use server";

import { refresh } from "next/cache";
import type { DeclarationError, PaymentMethod } from "@/domain/fees/declaration";
import { getFeeSettings } from "@/lib/fees/settings";
import { currentFiscalYear, getSignedInMemberId, todayInBerlin } from "@/lib/fees/session";
import { supabaseFeeStore } from "@/lib/fees/store";
import { declarePayment } from "@/services/fees/feeService";

export type DeclareState =
  | { status: "idle" }
  | { status: "declared" }
  | { status: "invalid"; error: DeclarationError | "method" }
  | { status: "error" };

const methods: PaymentMethod[] = ["paypal", "bank_transfer"];

// "Ich habe bezahlt" (card #82, specs § 8 step 4). The member, the fiscal
// year, the amount and the reference are decided here, never by the browser:
// the form only sends the way of paying and the day of the payment.
export async function declareFeePayment(_previous: DeclareState, formData: FormData): Promise<DeclareState> {
  const method = String(formData.get("method") ?? "") as PaymentMethod;
  if (!methods.includes(method)) return { status: "invalid", error: "method" };

  try {
    const memberId = await getSignedInMemberId();
    if (!memberId) return { status: "error" };

    const today = todayInBerlin();
    const result = await declarePayment(
      {
        memberId,
        fiscalYear: currentFiscalYear(),
        method,
        paidOn: String(formData.get("paidOn") ?? "") || today,
        today,
      },
      {
        store: supabaseFeeStore,
        settings: await getFeeSettings(),
        // TODO(#67): e-mail to the treasurer once the e-mail service (PR #29)
        // is merged. Until then she sees open declarations on her page (#87).
        notifyTreasurer: async () => {},
      },
    );

    if (!result.ok) {
      return result.error === "unknown_member" ? { status: "error" } : { status: "invalid", error: result.error };
    }
    // Shows the new state of the fee and the history on the page.
    refresh();
    return { status: "declared" };
  } catch (error) {
    // Only the message: it never contains the member's data.
    console.error("fee declaration failed", error instanceof Error ? error.message : error);
    return { status: "error" };
  }
}
