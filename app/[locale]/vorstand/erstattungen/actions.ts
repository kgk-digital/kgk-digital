"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { decideClaim, type DecideResult } from "@/lib/reimbursements/board";

export type DecisionState = { status: "idle" | DecideResult | "invalid" | "error" };

const schema = z.object({
  id: z.uuid(),
  decision: z.enum(["approved", "rejected", "paid"]),
  note: z.string().max(300).optional(),
});

// Approve, reject or mark as paid (card #130). The database checks the role
// (treasurer or chair, second factor) and the order of the steps.
export async function decideClaimAction(_previous: DecisionState, formData: FormData): Promise<DecisionState> {
  const parsed = schema.safeParse({
    id: formData.get("id"),
    decision: formData.get("decision"),
    note: String(formData.get("note") ?? "").trim() || undefined,
  });
  if (!parsed.success) return { status: "invalid" };
  const { id, decision, note } = parsed.data;
  // A rejection is explained to the member.
  if (decision === "rejected" && !note) return { status: "invalid" };

  try {
    const result = await decideClaim(id, decision, note ?? null);
    if (result !== "done") return { status: result };
  } catch (error) {
    console.error("expense claim not decided", error instanceof Error ? error.message : error);
    return { status: "error" };
  }
  refresh();
  return { status: "done" };
}
