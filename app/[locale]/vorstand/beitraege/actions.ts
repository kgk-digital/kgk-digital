"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { canManageFees, decidePayment } from "@/lib/fees/boardStore";

export type DecideState = { status: "idle" | "confirmed" | "rejected" | "not_open" | "error" };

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
    // TODO(#67): tell the member by e-mail (payment-confirmed, or not received)
    // once the e-mail service (PR #29) is merged. Until then they see it on
    // their page "Mein Beitrag" (#82).
    refresh();
    return { status: result };
  } catch (error) {
    // Only the message: it never contains the member's data.
    console.error("payment decision failed", error instanceof Error ? error.message : error);
    return { status: "error" };
  }
}
