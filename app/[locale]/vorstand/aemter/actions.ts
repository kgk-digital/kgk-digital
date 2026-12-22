"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { endMandate, recordMandate, ResetForbidden, supabaseSecondFactors } from "@/lib/board/mandates";
import { resetSecondFactor } from "@/services/auth/secondFactor";
import { mandateEnd, newMandate, type MandateError } from "@/services/board/mandates";

export type MandateState = {
  status: "idle" | "recorded" | "ended" | "reset" | "none" | "error" | MandateError;
  values?: Record<string, string>; // what was typed, when it was refused
  version: number; // changes with every answer: the form starts again from `values`
};

// The database checks the role and the second factor in all three actions, and
// writes the audit trail.

export async function recordNewMandate(previous: MandateState, formData: FormData): Promise<MandateState> {
  return changeMandate(previous, formData, "recorded", async (values) => {
    const input = newMandate.safeParse(values);
    return input.success ? recordMandate(input.data) : "invalid";
  });
}

export async function endBoardMandate(previous: MandateState, formData: FormData): Promise<MandateState> {
  return changeMandate(previous, formData, "ended", async (values) => {
    const input = mandateEnd.safeParse(values);
    return input.success ? endMandate(input.data) : "invalid";
  });
}

async function changeMandate(
  previous: MandateState,
  formData: FormData,
  done: "recorded" | "ended",
  change: (values: Record<string, string>) => Promise<MandateError | null>,
): Promise<MandateState> {
  const version = previous.version + 1;
  const values = Object.fromEntries(
    ["memberId", "roleId", "startsOn", "mandateId", "endsOn"].map((name) => [name, String(formData.get(name) ?? "").slice(0, 50)]),
  );
  try {
    const refusal = await change(values);
    if (refusal) return { status: refusal, values, version };
  } catch (error) {
    console.error("mandate not saved", error instanceof Error ? error.message : error);
    return { status: "error", values, version };
  }
  refresh();
  return { status: done, version };
}

export async function resetMemberSecondFactor(previous: MandateState, formData: FormData): Promise<MandateState> {
  const version = previous.version + 1;
  const memberId = z.uuid().safeParse(formData.get("memberId"));
  if (!memberId.success) return { status: "invalid", version };
  try {
    return { status: await resetSecondFactor(memberId.data, supabaseSecondFactors), version };
  } catch (error) {
    if (error instanceof ResetForbidden) return { status: "forbidden", version };
    console.error("second factor not reset", error instanceof Error ? error.message : error);
    return { status: "error", values: { memberId: memberId.data }, version };
  }
}
